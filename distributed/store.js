#!/usr/bin/env node

const transmitTimeout = 1000;

module.exports = function initStore(node, coordinators) {
    const store = new Map();

    node.on('store_read', (req) => {
        if (!store.has(req.body.key)) {
            store.set(req.body.key, null);
        }
        node.reply(req, { type: 'read_ok', value: store.get(req.body.key) });
    });
    
    node.on('store_write', (req) => {
        store.set(req.body.key, req.body.value);
        node.reply(req, { type: 'write_ok' });
    });

    node.on('store_cas', (req) => {
        if (!store.has(req.body.key)) {
            store.set(req.body.key, null);
        }
        const val = store.get(req.body.key);
        if (val !== req.body.from) {
            node.reply(req, { type: 'error', code: 22, text: `For key ${req.body.key}, expected ${req.body.from}, but had ${val}` });
            return;
        }
        store.set(req.body.key, req.body.to);
        node.reply(req, { type: 'cas_ok' });
    });

    const transmit = async (req) => {
        const startCoordinatorIndex = Math.floor(Math.random() * coordinators.length);
        let tries = 0;
        while (tries < coordinators.length) {
            const coordinator = coordinators[(startCoordinatorIndex + tries) % coordinators.length];
            try {
                console.error(`Try ${tries} of ${coordinators.length}: transmitting request to coordinator ${coordinator}`);
                const res = await Promise.race([
                    node.rpc(coordinator, req.body),
                    new Promise((_, reject) => {
                        setTimeout(() => {
                            reject(new Error('Timeout'));
                        }, transmitTimeout);
                    })
                ]);
                console.error(`Try ${tries} of ${coordinators.length}: transmitted request to coordinator ${coordinator} succeeded`);
                node.reply(req, res);
                return;
            } catch (err) {
                if (err.message !== 'Timeout') {
                    console.error(`Try ${tries} of ${coordinators.length}: coordinator returned error ${err.text}`);
                    node.reply(req, { type: 'error', code: 14, text: err.text });
                    return;
                }
                console.error(`Try ${tries} of ${coordinators.length}: transmitted request to coordinator ${coordinator} timed out`);
                tries++;
            }
        }
        console.error(`No coordinator available`);
        node.reply(req, { type: 'error', code: 14, text: 'No coordinator available' });
    };

    node.on('read', transmit);
    node.on('write', transmit);
    node.on('cas', transmit);
};
#!/usr/bin/env node

const transmitTimeout = 100;

module.exports = function initStore(node, coordinators) {
    const store = new Map();

    node.on('store_read', (req) => {
        if (!store.has(req.body.key)) {
            store.set(req.body.key, { value: null, timestamp: req.body.timestamp });
        }
        const data = store.get(req.body.key);
        node.reply(req, { ...data, type: 'store_read_ok' });
    });
    
    node.on('store_write', (req) => {
        const ts = store.get(req.body.key)?.timestamp || 0;
        if (ts < req.body.timestamp) {
            store.set(req.body.key, { value: req.body.value, timestamp: req.body.timestamp });
        }
        node.reply(req, { type: 'store_write_ok' });
    });

    node.on('store_cas', (req) => {
        if (!store.has(req.body.key)) {
            store.set(req.body.key, { value: null, timestamp: req.body.timestamp });
        }

        const record = store.get(req.body.key);
        if (record.timestamp <= req.body.timestamp && record.value == req.body.from) {
            record.value = req.body.to;
            record.timestamp = req.body.timestamp;
            node.reply(req, { type: 'store_cas_ok' });
        } else {
            node.reply(req, { type: 'store_cas_fail' });
        }
    })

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
#!/usr/bin/env node

const Hashring = require('./hashring.js');

const R = 2;
const W = 2;
const REPLICAS = 3;

module.exports = function initCoordinator(node, stores) {
    const hashring = new Hashring(stores);

    const log = (msg) => {
        console.error(`${new Date()}: ${msg}`);
    }

    const requestAll = (nodeIds, threshold, makeRequest, cleanup = () => {}) => {
        return new Promise((resolve, reject) => {
            const replies = new Map();
            const fails = new Map();
            let resolved = false;
            for (const nodeId of nodeIds) {
                makeRequest(nodeId).then(
                    res => replies.set(nodeId, res),
                    err => fails.set(nodeId, err),
                ).finally(() => {
                    if (replies.size + fails.size === nodeIds.length) {
                        cleanup(replies, fails);
                    }
                    if (resolved) {
                        return;
                    }
                    if (replies.size >= threshold) {
                        resolve([...replies.values()]);
                    }
                    if (fails.size > nodeIds.length - threshold) {
                        reject(new Error(`Got ${fails.size} fails for the request, no way to resolve with ${threshold} successful responses`));
                    }
                })
            }
        });
    }

    node.on('read', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`read key ${req.body.key} from nodes ${nodeIds}`);

        try {
            let replies = await requestAll(nodeIds, R, nodeId => node.rpc(nodeId, { ...req.body, type: 'store_read' }));
            if (replies.some(r => r.value !== replies[0].value)) {
                log(`Found read inconsistency for the key ${req.body.key}: ${JSON.stringify(replies)}`);
            }
            node.reply(req, { ...replies[0], type: 'read_ok' });

        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
    });

    node.on('write', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`write key ${req.body.key} to node ${nodeIds}`);

        const cleanup = (replies, fails) => {
            if (fails.size > 0) {
                log(`Could not write to the ${req.body.key} of the nodes ${[...fails.keys()]}`);
            }
        };
        try {
            let replies = await requestAll(nodeIds, W, nodeId => node.rpc(nodeId, { ...req.body, type: 'store_write' }), cleanup);
            node.reply(req, { ...replies[0], type: 'write_ok' });
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
    });

    node.on('cas', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`cas key ${req.body.key} from nodes ${nodeIds}`);

        let replies;
        try {
            replies = await requestAll(nodeIds, R, nodeId => node.rpc(nodeId, { key: req.body.key, type: 'store_read' }));
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
        
        log("Replies are", JSON.stringify(replies));
        const val = replies[0].value;
        if (replies.some(r => r.value !== val)) {
            log(`Found read inconsistency in cas operation for the key ${req.body.key}: ${JSON.stringify(replies)}`);
        }

        if (val !== req.body.from) {
            node.reply(req, { type: 'error', code: 22, text: `For the key ${req.body.key}, expected ${req.body.from}, but had ${val}` });
            return;
        }
        
        const cleanup = (replies, fails) => {
            if (fails.size > 0) {
                log(`Could not write (cas) to the ${req.body.key} of the nodes ${[...fails.keys()]}`);
            }
        };
        try {
            await requestAll(nodeIds, W, nodeId => node.rpc(nodeId, { key: req.body.key, value: req.body.to, type: 'store_write' }), cleanup);
            node.reply(req, { type: 'cas_ok' });
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
    });
};

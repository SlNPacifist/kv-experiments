#!/usr/bin/env node

const Hashring = require('./hashring.js');

const R = 2;
const W = 2;
const REPLICAS = 3;

module.exports = function initCoordinator(node, stores) {
    const hashring = new Hashring(stores);

    const log = (msg, ...args) => {
        console.error(`${new Date()}: ${msg}`, ...args);
    }

    const request = (nodeId, body, type, timestamp) => {
        return node.rpc(nodeId, { ...body, type, timestamp });
    }

    const now = () => {
        return Date.now() + Math.random();
    }

    const requestAll = (nodeIds, threshold, makeRequest, cleanup = () => {}) => {
        return new Promise((resolve, reject) => {
            const replies = new Map();
            const fails = new Map();
            let isSettled = false;
            let isCleaned = false;
            for (const nodeId of nodeIds) {
                makeRequest(nodeId).then(
                    res => replies.set(nodeId, res),
                    err => fails.set(nodeId, err),
                ).finally(() => {
                    log("Finally is called with", replies.size, fails.size);
                    if (!isSettled && replies.size >= threshold) {
                        log("Finally is calling resolve");
                        resolve([...replies.values()]);
                        isSettled = true;
                    }
                    if (!isSettled && fails.size > nodeIds.length - threshold) {
                        log("Finally is calling reject")
                        reject(new Error(`Got ${fails.size} fails for the request, no way to resolve with ${threshold} successful responses`));
                        isSettled = true;
                    }
                    if (!isCleaned && replies.size + fails.size === nodeIds.length) {
                        log("Finally is calling cleanup")
                        process.nextTick(() => cleanup(replies, fails));
                        isCleaned = true;
                    }
                })
            }
        });
    }

    node.on('read', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`read key ${req.body.key} from nodes ${nodeIds}`);
        const timestamp = now();

        try {
            let latest;
            const cleanup = (replies, fails) => {
                if (!latest) {
                    log("Nothing to cleanup in read operation due to reject", req);
                    return;
                }
                log("Cleanup for read request", req, [...replies.keys(), ...fails.keys()]);
                const nodeIds = [
                    ...replies.keys().filter(key => replies.get(key).timestamp !== latest.timestamp),
                    ...fails.keys()
                ];
                log("Cleanup will clean nodes", nodeIds);
                for (const nodeId of nodeIds) {
                    log(`Restoring value for key ${req.body.key} of node ${nodeId} to ${JSON.stringify(latest)}`);
                    request(nodeId, { key: req.body.key, value: latest.value }, "store_write", latest.timestamp)
                        .catch(() => {
                            log("Could not cleanup read for node", nodeId);
                        });
                }
            }
            log("Making read request", req);
            let replies = await requestAll(nodeIds, R, nodeId => request(nodeId, req.body, 'store_read', timestamp), cleanup);
            log("Got reply for read request", req);
            latest = replies.reduce((max, r) => r.timestamp > max.timestamp ? r : max);
            log("Latest read value is", latest, req)

            if (replies.some(r => r.value !== latest.value)) {
                log(`Found read inconsistency for the key ${req.body.key}: ${JSON.stringify(replies)}`);
            }
            node.reply(req, { value: latest.value, type: 'read_ok' });
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
    });

    node.on('write', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`write key ${req.body.key} to node ${nodeIds}`);
        const timestamp = now();

        const cleanup = (replies, fails) => {
            if (fails.size > 0) {
                log(`Could not write to the ${req.body.key} of the nodes ${[...fails.keys()]}`);
            }
        };
        try {
            let replies = await requestAll(nodeIds, W, nodeId => request(nodeId, req.body, 'store_write', timestamp), cleanup);
            node.reply(req, { type: 'write_ok' });
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
    });

    node.on('cas', async (req) => {
        const nodeIds = hashring.getNodes(req.body.key, REPLICAS);
        log(`cas key ${req.body.key} from nodes ${nodeIds}`);
        const timestamp = now();

        const cleanup = (replies, fails) => {
            if (fails.size > 0) {
                log(`Could not write (cas) to the ${req.body.key} of the nodes ${[...fails.keys()]}`);
            }
        };

        let replies;
        try {
            const requestNode = async nodeId => {
                const res = await request(nodeId, req.body, 'store_cas', timestamp);
                if (res.type !== "store_cas_ok") {
                    throw new Error(`Node replied with ${res.type}`);
                }
            }
            replies = await requestAll(nodeIds, R, requestNode, cleanup);
            node.reply(req, { type: 'cas_ok' });
        } catch (e) {
            node.reply(req, { type: 'error', code: 14, text: e.message });
        }
        
        log("Replies are", JSON.stringify(replies));
    });
};

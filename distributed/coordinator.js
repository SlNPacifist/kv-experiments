#!/usr/bin/env node

const Hashring = require('./hashring.js');

module.exports = function initCoordinator(node, stores) {
    const hashring = new Hashring(stores);

    node.on('read', (req) => {
        const nodeId = hashring.getNode(req.body.key);
        console.error(`read key ${req.body.key} from node ${nodeId}`);
        node.rpc(nodeId, { ...req.body, type: 'store_read' }).then((res) => {
            node.reply(req, { ...res, type: 'read_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });

    node.on('write', (req) => {
        const nodeId = hashring.getNode(req.body.key);
        console.error(`write key ${req.body.key} to node ${nodeId}`);
        node.rpc(nodeId, { ...req.body, type: 'store_write' }).then((res) => {
            node.reply(req, { ...res, type: 'write_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });

    node.on('cas', (req) => {
        const nodeId = hashring.getNode(req.body.key);
        console.error(`cas key ${req.body.key} from node ${nodeId}`);
        node.rpc(nodeId, { ...req.body, type: 'store_cas' }).then((res) => {
            node.reply(req, { ...res, type: 'cas_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });
};

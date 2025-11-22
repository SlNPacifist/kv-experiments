#!/usr/bin/env node

module.exports = function initCoordinator(node, stores) {
    node.on('read', (req) => {
        node.rpc(stores[0], { ...req.body, type: 'store_read' }).then((res) => {
            node.reply(req, { ...res, type: 'read_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });

    node.on('write', (req) => {
        node.rpc(stores[0], { ...req.body, type: 'store_write' }).then((res) => {
            node.reply(req, { ...res, type: 'write_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });

    node.on('cas', (req) => {
        node.rpc(stores[0], { ...req.body, type: 'store_cas' }).then((res) => {
            node.reply(req, { ...res, type: 'cas_ok' });
        }).catch((err) => {
            node.reply(req, { type: 'error', code: 14, text: err.text });
        });
    });
};

#!/usr/bin/env node

// import { initInstance } from '../io.mjs';
const node = require('../node.js');
node.main();

const store = new Map();

node.on('read', (req) => {
    if (!store.has(req.body.key)) {
        node.reply(req, { type: 'error', code: 20, text: `Key ${req.body.key} was not found` });
        return;
    }
    node.reply(req, { type: 'read_ok', value: store.get(req.body.key) });
});

node.on('write', (req) => {
    store.set(req.body.key, req.body.value);
    node.reply(req, { type: 'write_ok' });
});

node.on('cas', (req) => {
    if (!store.has(req.body.key)) {
        node.reply(req, { type: 'error', code: 20, text: `Key ${req.body.key} was not found` });
        return;
    }
    const val = store.get(req.body.key);
    if (val !== req.body.from) {
        node.reply(req, { type: 'error', code: 22, text: `For key ${req.body.key}, expected ${req.body.from}, but had ${val}` });
        return;
    }
    store.set(req.body.key, req.body.to);
    node.reply(req, { type: 'cas_ok' });
});
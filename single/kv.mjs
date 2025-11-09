#!/usr/bin/env node

import { initInstance } from '../io.mjs';

const instance = initInstance();

instance.on('message', (message) => {
    
    console.error('Received message:', message);
});

instance.on('error', (error) => {
    console.error('Error:', error);
});

instance.on('close', () => {
    console.error('Closed');
});
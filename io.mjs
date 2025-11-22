import readline from 'readline';
import EventEmitter from 'events';
export function initInstance() {
    const emitter = new EventEmitter();

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: false
    });
    
    rl.on('line', (line) => {
        try {
            if (line.trim() === '') {
                return;
            }
    
            const jsonObject = JSON.parse(line);
            emitter.emit('message', jsonObject);
        } catch (error) {
            emitter.emit('error', error);
        }
    });
    
    rl.on('close', () => {
        emitter.emit('close');
    });
    
    rl.on('error', (error) => {
        emitter.emit('error', error);
    });

    emitter.send = (message) => {
        rl.write(JSON.stringify(message));
    };

    emitter.reply = (request, message) => {
        message.in_reply_to = request.body.msg_id;
        emitter.send(message);
    }

    return emitter;
}

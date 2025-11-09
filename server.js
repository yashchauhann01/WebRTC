// All the Backend stuff here
import express from 'express';
import https from 'https';
import fs from 'fs';
import {Server} from 'socket.io';
const app = express(); // create an express app
// import http from 'http';
const httpsServer = https.createServer({
    cert : fs.readFileSync('./cert/server.crt'),
    key: fs.readFileSync('./cert/server.key')
},app);
app.use(express.static('public')); //app.use(middleware)
const io = new Server(httpsServer, {cors:{origin:'*'}});  // If any new user arrives, connection build
io.on('connection', socket=>{
    socket.on('join-meeting', ()=>{  // after arrive , it will take some action  // e.g join the meeting
        console.log('User joined the meeting');
        const peers = [...io.sockets.sockets.keys()].filter(id=>id!==socket.id); // all the peers except the current user
        socket.emit('peers', peers);  // emit fire
    })
    socket.on('leave-meeting', ()=>{
        console.log('User left the meeting');
    })
    socket.on('signal', (to, description, candidate)=> {
        // communicate between to and from
        if(to){
            // to - identfies the target recipient
            // description - contains the SDP(sesson Description Protocol)
            // candidate - Contains ICE (Interactive Connectivity Establishment) candidate information
            io.to(to).emit('signal',
                {from: socket.id, description, candidate});
        }
    })
})
// Start Https Server
httpsServer.listen(1234, "0.0.0.0", () => {
    console.log('Server is running on port 1234', 'https://<YOUR_LOCAL_IP>:1234');
});

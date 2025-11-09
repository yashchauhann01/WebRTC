window.addEventListener('load', bindEvents);

let localStream;
let socket;
let peers = {}; // {peerId: RTCPeerConnection}

function bindEvents() {
    document.querySelector('#join')
        .addEventListener('click', joinMeeting);
}

async function joinMeeting() {
    console.log('Joining meeting');

    // 1️⃣ Get camera & microphone
    localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user' }
    });

    const video = document.querySelector('#video');
    video.srcObject = localStream;
    video.muted = true; // mute self
    video.playsInline = true;

    // 2️⃣ Connect to Socket.IO server (use your LAN IP)
    socket = io('https://192.168.0.108:1234'); // Replace with your LAN IP
    registerSocketEvents();

    // 3️⃣ Join meeting
    socket.emit('join-meeting');
}

// ---- Mute / Unmute Mic ----
document.getElementById('mute').addEventListener('click', () => {
    localStream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
    });
    // Optionally change button icon
    const micIcon = document.querySelector('#mute i');
    micIcon.dataset.lucide = localStream.getAudioTracks()[0].enabled ? 'mic' : 'mic-off';
    lucide.createIcons();
});

// ---- Toggle Video ----
document.getElementById('video-toggle').addEventListener('click', () => {
    localStream.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
    });
    // Optionally change button icon
    const camIcon = document.querySelector('#video-toggle i');
    camIcon.dataset.lucide = localStream.getVideoTracks()[0].enabled ? 'video' : 'video-off';
    lucide.createIcons();
});

document.getElementById('leave').addEventListener('click', () => {
    // Stop all tracks
    localStream.getTracks().forEach(track => track.stop());
    
    // Remove all remote video elements
    Object.keys(peers).forEach(id => {
        const v = document.getElementById('v-' + id);
        if(v) v.remove();
        peers[id].close();
    });

    // Reset local video
    document.getElementById('video').srcObject = null;

    // Disconnect socket
    if(socket) socket.disconnect();
    peers = {};
});


function registerSocketEvents() {
    // Receive existing peers
    socket.on('peers', async (peerIds) => {
        for (let id of peerIds) {
            const pc = makePeerConnection(id);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('signal', id, pc.localDescription, null); // send offer
        }
    });

    // Receive signals (offer, answer, ICE)
    socket.on('signal', async ({ from, description, candidate }) => {
        const pc = makePeerConnection(from);

        // 1️⃣ Handle SDP
        if (description) {
            if (description.type === 'offer') {
                await pc.setRemoteDescription(description);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit('signal', from, pc.localDescription, null);
            } else {
                await pc.setRemoteDescription(description);
            }
        }

        // 2️⃣ Handle ICE candidates
        if (candidate) {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                console.error('Error adding ICE candidate', err);
            }
        }
    });
}

// Create or reuse RTCPeerConnection
function makePeerConnection(id) {
    if (peers[id]) return peers[id];

    const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    // Add local tracks
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    // Send ICE candidates to server
    pc.onicecandidate = (e) => {
        if (e.candidate) {
            socket.emit('signal', id, null, e.candidate);
        }
    };

    // Receive remote tracks
    pc.ontrack = (e) => {
        let v = document.getElementById('v-' + id);
        if (!v) {
            v = document.createElement('video');
            v.id = 'v-' + id;
            v.autoplay = true;
            v.playsInline = true;
            v.className = 'tile';
            document.querySelector('#grid').appendChild(v);
        }
        v.srcObject = e.streams[0];
    };

    peers[id] = pc;
    return pc;
}

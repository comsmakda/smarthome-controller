const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mqtt = require('mqtt');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));
app.use(express.json());

const lampu = [
  { id: 0, nama: 'Ruang Tamu', cmd: 'rumah/ruangtamu/cmd', status: 'rumah/ruangtamu/status' },
  { id: 1, nama: 'Dapur', cmd: 'rumah/dapur/cmd', status: 'rumah/dapur/status' },
  { id: 2, nama: 'Kamar 1', cmd: 'rumah/kamar1/cmd', status: 'rumah/kamar1/status' },
  { id: 3, nama: 'Kamar 2', cmd: 'rumah/kamar2/cmd', status: 'rumah/kamar2/status' },
  { id: 4, nama: 'Teras', cmd: 'rumah/teras/cmd', status: 'rumah/teras/status' },
  { id: 5, nama: 'Ruang Tamu 2', cmd: 'rumah/ruangtamu2/cmd', status: 'rumah/ruangtamu2/status' }
];

let state = lampu.map(l => ({ id: l.id, nama: l.nama, on: false }));
let mqttConnected = false;

const MQTT_URL = process.env.MQTT_URL || 'wss://localhost';
const MQTT_USER = process.env.MQTT_USER || '';
const MQTT_PASS = process.env.MQTT_PASS || '';

const mqttClient = mqtt.connect(MQTT_URL, {
  username: MQTT_USER,
  password: MQTT_PASS,
  reconnectPeriod: 3000
});

mqttClient.on('connect', () => {
  mqttConnected = true;
  console.log('Terhubung ke broker MQTT');
  lampu.forEach(l => mqttClient.subscribe(l.status));
  io.emit('mqtt_status', true);
});

mqttClient.on('reconnect', () => {
  console.log('Mencoba menyambung ulang ke broker MQTT...');
});

mqttClient.on('close', () => {
  mqttConnected = false;
  io.emit('mqtt_status', false);
});

mqttClient.on('error', (err) => {
  console.error('MQTT error:', err.message);
});

mqttClient.on('message', (topic, payload) => {
  const item = lampu.find(l => l.status === topic);
  if (item) {
    const s = state.find(x => x.id === item.id);
    s.on = payload.toString() === 'ON';
    io.emit('state', state);
  }
});

app.get('/api/state', (req, res) => {
  res.json({ state, mqttConnected });
});

app.post('/api/toggle/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const item = lampu.find(l => l.id === id);
  const s = state.find(x => x.id === id);
  if (!item || !s) return res.status(404).json({ error: 'Lampu tidak ditemukan' });
  if (!mqttConnected) return res.status(503).json({ error: 'Broker MQTT belum terhubung' });

  const nextVal = !s.on;
  mqttClient.publish(item.cmd, nextVal ? 'ON' : 'OFF');
  res.json({ ok: true });
});

io.on('connection', (socket) => {
  socket.emit('state', state);
  socket.emit('mqtt_status', mqttConnected);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Smart Home Controller jalan di port ${PORT}`));
# Smart Home Controller (ESP32 + MQTT + Web)

App controller untuk smart home miniatur (LED) berbasis ESP32, dikendalikan
lewat web app yang di-hosting terpisah di Coolify. Komunikasi ESP32 <-> app
lewat broker MQTT, jadi ESP32 boleh nyambung dari jaringan WiFi manapun
(cocok untuk demo di luar kota) selama ada koneksi internet.

## Struktur folder

```
smarthome-controller/
  server.js          -> backend Node.js (Express + Socket.IO + MQTT client)
  package.json
  Dockerfile          -> untuk deploy app ini ke Coolify
  public/index.html   -> halaman web controller
  .env.example         -> contoh environment variable
  mosquitto/
    mosquitto.conf     -> config broker MQTT
```

## 1. Deploy broker Mosquitto di Coolify

1. Di Coolify, buat **New Resource -> Docker Image**, isi image: `eclipse-mosquitto:2`
2. Mount volume/file:
   - `mosquitto/mosquitto.conf` -> `/mosquitto/config/mosquitto.conf`
   - file `passwd` (buat dulu, lihat langkah 3) -> `/mosquitto/config/passwd`
3. Generate file password di komputer lokal (butuh mosquitto-clients terinstall):
   ```bash
   mosquitto_passwd -c passwd namauser
   ```
   Ini akan membuat file `passwd` berisi hash password. Upload file ini ke
   volume Coolify sesuai path di atas.
4. Expose port **1883** ke publik (karena ESP32 akan connect dari luar jaringan
   Coolify saat demo). Port 9001 (websocket) opsional, tidak dipakai di setup
   ini karena browser cukup lewat backend Node via Socket.IO.
5. Catat domain/IP publik broker ini, akan dipakai sebagai `MQTT_HOST`.

## 2. Deploy app controller (folder ini) di Coolify

1. Push folder ini ke repo Git (GitHub/GitLab), lalu di Coolify buat
   **New Resource -> Application** dari repo tersebut. Coolify akan otomatis
   mendeteksi `Dockerfile`.
2. Set environment variable di Coolify (App -> Environment Variables):
   ```
   MQTT_HOST=<domain broker mosquitto>
   MQTT_PORT=1883
   MQTT_USER=namauser
   MQTT_PASS=<password yang dibuat di langkah 1.3>
   ```
3. Deploy. Setelah selesai, Coolify akan kasih domain publik untuk app ini
   (atau setup domain custom di Settings -> Domains).
4. Buka domain tersebut di browser -> tampil halaman kontrol lampu.

## 3. Setup ESP32

1. Buka file firmware ESP32 (lihat percakapan sebelumnya / bagian di bawah),
   install library **PubSubClient** lewat Arduino Library Manager.
2. Ganti bagian berikut di kode firmware:
   ```cpp
   const char* ssid = "NAMA_WIFI_DEMO";
   const char* password = "PASSWORD_WIFI_DEMO";
   const char* mqtt_server = "<domain broker mosquitto>";
   const char* mqtt_user = "namauser";
   const char* mqtt_pass = "<password broker>";
   ```
3. Upload ke ESP32. Saat demo di luar kota, tinggal sambungkan ESP32 ke WiFi
   apapun yang ada internet (ganti ssid/password sesuai lokasi, atau pakai
   WiFiManager kalau mau ganti-ganti WiFi tanpa re-upload firmware).

## 4. Testing

- Buka domain app controller di browser -> badge status harus berubah
  jadi "Terhubung ke broker MQTT" kalau ESP32 dan app sama-sama sudah
  connect ke broker.
- Klik tombol lampu -> LED di ESP32 harus langsung merespons, dan status
  di halaman web ikut update real-time (via MQTT retained message + Socket.IO).

## Catatan keamanan

- Broker MQTT WAJIB pakai `allow_anonymous false` + password, karena port-nya
  terbuka ke publik. Tanpa ini, siapapun bisa kirim perintah ke ESP32 kamu.
- Untuk keamanan lebih, bisa tambahkan TLS (port 8883) di Mosquitto kalau
  nanti sudah lewat tahap demo/prototipe.

# Thử Shorts "nâng cấp liên tục" (cutaway, 9:16)

Bản thử "Pháo đài chống chuột" (11/12/2026), dàn cảnh viết tay. Chưa gắn vào studio.

- `lines.txt`, `caps.txt`: lời dẫn (giọng "Adam bựa") và phụ đề cắt tay (`*từ*` tô vàng).
- `align.py`: Whisper chia thời gian từng chữ → `words.json`.
- `gen.ts`: dàn cảnh theo từng chữ (máy quay gần, Bối tự đóng/xúc/đổ, công trình mọc dần, Bối và Beo luôn trong khung) → `anim/sNN.json`, `plan.json`.
- `compose.ts`: render, nhạc nền + tiếng tổng hợp + tiếng thu thật (`assets/sfx/`), -14 LUFS, phụ đề.
- `still.ts`, `shots.sh`: ảnh tĩnh kiểm tra.

Đường dẫn trong các tệp trỏ vào thư mục tạm của phiên làm thử; khi gắn vào studio sẽ viết lại.

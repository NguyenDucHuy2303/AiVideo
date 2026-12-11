# Thành phần bên thứ ba

Những gì Wata Video Studio dùng để làm video, kèm giấy phép đã đọc từ nguồn chính thức (bản kiểm tra ngày 10/12/2026, `~/wata-audit-2026-12-10/LICENSE_AND_COMMERCIAL_AUDIT.md`). Muốn thêm mô hình hay thư viện mới thì phải thêm một dòng vào đây, kèm nguồn chính thức, **trước khi** tải về.

## Dùng trong video (thương mại được)

| Thành phần | Dùng để | Giấy phép | Nguồn |
|---|---|---|---|
| FLUX.2 klein 4B (GGUF của unsloth) | vẽ tranh nền | Apache-2.0 | https://huggingface.co/black-forest-labs/FLUX.2-klein-4B |
| FLUX.2 small decoder | giải mã ảnh của FLUX | Apache-2.0 | https://huggingface.co/black-forest-labs/FLUX.2-small-decoder |
| Qwen3-4B (GGUF của unsloth) | bộ mã văn bản của FLUX klein | Apache-2.0 | https://huggingface.co/Qwen/Qwen3-4B |
| stable-diffusion.cpp | chạy FLUX trên CPU | MIT | https://github.com/leejet/stable-diffusion.cpp |
| VieNeu-TTS v3 Turbo + 25 giọng mẫu (`voices_v3_turbo.json`) | giọng tiếng Việt | Apache-2.0; FAQ: “May I use the preset voices and the generated audio commercially? — Yes” | https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo |
| Kokoro-82M (ONNX qua kokoro-onnx) | giọng tiếng Anh | mô hình Apache-2.0; kokoro-onnx MIT | https://huggingface.co/hexgrad/Kokoro-82M |
| Whisper large-v3-turbo qua faster-whisper | nghe lại tiếng Anh, khớp thời gian | MIT | https://github.com/openai/whisper, https://github.com/SYSTRAN/faster-whisper |
| Rhubarb Lip Sync | khớp môi | MIT | `vendor/rhubarb/LICENSE.md` |
| Microsoft Fluent Emoji | hình trên bảng giải thích | MIT | https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE |
| Lucide | biểu tượng | ISC | `assets/icons/LICENSE-lucide` |
| Rough.js | bảng kiểu vẽ tay | MIT | `vendor/js/rough.LICENSE` |
| Noto Sans | chữ, phụ đề | SIL OFL 1.1 | `assets/fonts/OFL.txt` |
| Quaternius Universal Animation Library | thử nhân vật 3D | CC0 | https://quaternius.com/packs/universalanimationlibrary.html |
| Tiếng động thu thật `assets/sfx/` (chuột, mèo, quạ, gà, dê, trâu, ếch, búa gỗ, xẻng, nước, mưa, sấm, đồng xu) | Shorts nâng cấp liên tục | CC0 / Public domain | OpenGameArt và Wikimedia Commons, từng tệp ghi ở `assets/sfx/NGUON.txt` |
| FFmpeg, Chrome không giao diện | dựng và xuất video | công cụ của hệ thống, không nằm trong video | |

## Bị chặn, không dùng cho kênh

| Thành phần | Lý do | Cách chặn |
|---|---|---|
| Giọng VieNeu cũ (`vieneu/assets/voices.json`: Binh, Doan, Ly, Ngoc, Tuyen, Vinh) | CC BY-NC 4.0, cấm thương mại | `src/tts/vieneu_worker.py` chỉ nhận giọng v3 Turbo |
| SD-Turbo | Stability AI Community License: phải đăng ký trước khi dùng thương mại | `bestImageGen` không tự chọn; chỉ dùng tay với `WATA_IMAGE_MODEL=sd-turbo` |
| FLUX.2 klein 9B, FLUX dev | FLUX Non-Commercial | không tải |
| F5-TTS, XTTS-v2, viXTTS, MusicGen | cấm thương mại | không tải |
| Piper vi_VN 25hours_single | giấy phép dữ liệu “Unknown” | không dùng |

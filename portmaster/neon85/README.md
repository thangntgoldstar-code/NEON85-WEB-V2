# NEON85 — X55 Synthwave Clock (PortMaster / ROCKNIX)

Ứng dụng đồng hồ để bàn toàn màn hình (1280×720) phong cách 80s neon synthwave tối ưu cho **Powkiddy X55 (ROCKNIX / PortMaster)**.

## Cài đặt vào Powkiddy X55
1. Tải file **`NEON85-X55-PortMaster.zip`** từ mục **Releases** hoặc **Actions Artifacts** trên GitHub.
2. Giải nén sẽ được 1 file `NEON85.sh` và 1 thư mục `neon85/`.
3. Chép cả `NEON85.sh` và thư mục `neon85/` vào đường dẫn `/roms/ports/` (hoặc `/storage/roms/ports/`) trên thẻ nhớ X55.
4. Trên máy X55, vào mục **Ports → NEON85** để khởi chạy.

## Điều khiển trên Powkiddy X55
- **L1 / R1**: Chuyển 6 chế độ (Đồng hồ, Lịch Âm-Dương, Bấm giờ, Đếm lùi, Báo thức, Giờ quốc tế)
- **L2 / R2**: Đổi nhanh Phông nền (L2) / Bảng màu neon (R2)
- **START**: Mở / Đóng Menu Cài đặt chính
- **SELECT**: Hiện hộp thoại Thoát ứng dụng
- **Ở màn hình Đồng hồ**: `←/→` đổi kiểu mặt đồng hồ · `↑` Thời tiết · `↓` Hướng dẫn & About · `X` 12H/24H · `B` ẩn/hiện HUD · `A` bật/tắt âm · `Y` Eco

## Tự thay nhạc nền & chuông báo thức
Chép file `.mp3 / .ogg / .wav / .m4a` vào `ports/neon85/audio/music/` hoặc `ports/neon85/audio/alarms/` (xem chi tiết trong `audio/HUONG_DAN_THAY_NHAC.txt`).

## Kiểm tra log nếu cần hỗ trợ
Mỗi lần chạy, ứng dụng tự ghi log chi tiết tại `ports/neon85/log.txt`.

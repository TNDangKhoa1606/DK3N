# MỘT XÁC BA HỒN

Game FPS đồng đội chạy trên trình duyệt máy tính. Mỗi server có một phòng chung, hai đội dùng chung góc nhìn trong từng đội. Server xử lý trận đấu ở 40 Hz.

## Chơi qua LAN

Dùng Node.js 22.12+ và npm. Từ thư mục DK3N trên máy chủ, chạy lần lượt

```sh
npm ci
npm run dev
```

Mở http://localhost:5173 trên máy chủ. Các máy cùng Wi-Fi nhập URL LAN mà terminal in ra, chọn IPv4 của card Wi-Fi hoặc Ethernet đang kết nối. HTTP và WebSocket dùng chung TCP 5173. Chỉ chạy trong LAN tin cậy. Nếu máy khác không vào được, kiểm tra chế độ cách ly thiết bị trên Wi-Fi và cho phép Node.js hoặc tạo quy tắc inbound TCP 5173 trên Windows Defender Firewall cho mạng Private, giới hạn Local subnet.

1. Người vào đầu tiên làm chủ phòng và chọn Solo Debug, 2v2 hoặc 3v3. Đổi chế độ sẽ bỏ các lựa chọn vai.
2. Nhập tên, bấm ô vai trong đội rồi bấm **Sẵn sàng**. Khi đủ 1, 4 hoặc 6 người, chủ phòng bấm **Bắt đầu**.
3. Bấm vào sân để khóa chuột. HUD góc trái liệt kê phím theo vai. Esc nhả chuột. Bấm **Phòng chờ** hoặc ngắt kết nối khi đang chơi sẽ kết thúc trận cho cả phòng.
4. Đội thắng hai hiệp thắng trận. Sau 90 giây mỗi hiệp có mưa đồ, nước bọt vô hạn và sát thương gấp đôi.

### Thử nhanh

- Solo có bia tập đứng yên. Di chuyển WASD, Tab đổi phun và đấm, giữ chuột trái 1,25 giây rồi thả để phun mạnh. T thử mù, R lau mắt.
- Chân bấm F gần ghế, Tay bấm E khi ghế đang bay rồi E lần nữa để ném mạnh. Với nước hoặc bánh mì, đưa tâm tay vào giữa và bấm E để dùng.
- Trong 2v2, Chân hỗ trợ bằng G nhặt, C đỡ và R lau. Miệng kiêm Tay dùng E để ném hoặc ăn. Trong 3v3, Tay điều khiển tâm riêng bằng chuột.

## Thay model

Đặt file GLB tự chứa mesh và texture, chẳng hạn model Sketchfab có quyền sử dụng, vào `client/public/models/props/chair.glb`. Mở `client/public/models/assets.json` và chỉnh slot `chair` nếu cần.

- `path` bắt đầu bằng `/models/`. Các thư mục còn lại là `masks`, `limbs` và `arena`.
- `targetSize` là cạnh lớn nhất theo mét sau khi xoay. `rotationOffset` là ba góc X, Y, Z theo radian. Mặt trước hướng về -Z.
- `pivot` nhận `center` hoặc `bottom`. `type` mô tả nhóm hình ảnh. Hitbox và chỉ số do server quyết định theo slot.
- F5 để tải lại. File thiếu hoặc lỗi sẽ giữ hình dựng sẵn. Dùng GLB không nén Draco.

## Nhân vật theo đội và ảnh mặt

Hai model đang dùng được nén từ `raw-models/blue_team.glb` và `raw-models/red_team.glb`. Chạy `node optimize-models.mjs` để tạo lại `blue.glb` và `red.glb`. Công cụ giữ danh sách khớp, chuyển texture sang WebP và chỉ dùng Meshoptimizer khi giảm lưới ngoại tuyến. Bản game không cần decoder từ CDN. Áo Đỏ theo mẫu gốc có màu vàng và xanh.

Các báo cáo `gltf-transform inspect` nằm trong `raw-models/*.csv`. Khi phòng dev trống, chạy `node model-qa.mjs` để đo hai model đã nén, hoặc thêm `--raw` để Playwright thay riêng hai phản hồi GLB bằng file gốc. Kết quả gồm ảnh và JSON trong `qa-screenshots/`. Cả hai lượt dùng cùng loader, hiệu ứng và tư thế, kể cả hỗ trợ diffuse của vật liệu specular/glossiness cũ.

Game có sẵn người dựng bằng code. Để dùng nhân vật có xương riêng, chọn mẫu người trưởng thành đầu trọc, mặc quần áo, tư thế A hoặc T và có quyền sử dụng. Với Sketchfab, chọn bản có rig và tải GLB hoặc glTF kèm texture. Với Mixamo, tải FBX có skin và bộ xương. Nếu cần chuyển đổi, nhập vào Blender, giữ Armature và Mesh, sau đó xuất glTF 2.0 dạng GLB kèm skin và texture, không nén Draco.

- Đặt model chung tại `client/public/models/characters/human.glb` (slot `character_default`). Để mặc hai áo khác nhau trên model ngoài, đặt thêm `blue.glb` và `red.glb` cùng thư mục, tương ứng `character_blue` và `character_red`. Nhân vật dùng Lambert với màu và texture gốc. Loader bỏ morph và ẩn các lớp răng, lưỡi, giác mạc phụ.
- Căn bàn chân ở đáy, mặt hướng -Z, trục đứng Y, chiều cao khoảng 1,75 m. Nếu model quay lưng, chỉnh `rotationOffset` thành `[0, 3.141593, 0]`. Kiểm tra vị trí mắt khoảng 1,65 m để lớp ảnh mặt và thương tích khớp. Tỷ lệ, hướng xương và tư thế nghỉ khác biệt có thể cần chỉnh lại trong Blender.
- Hỗ trợ tên kiểu CC_Base, ValveBiped, Mixamo, LeftUpperArm, UpperArm.L, Forearm_R, Thigh, Shin. Loader thử model đội trước, sau đó model chung rồi người dựng sẵn. Với mesh tĩnh, toàn thân lắc theo bước chân và lực đòn đánh. Hai đội dùng xương độc lập. Tay ở góc nhìn thứ nhất luôn dùng bộ tay 5 ngón dựng sẵn.
- Ở sảnh, chọn JPEG, PNG hoặc WebP. Game cắt vuông giữa ảnh rồi thu về 256×256. Ảnh của người giữ vai Miệng được dùng cho cả đội. Ảnh gửi đến server LAN khi chọn, chia sẻ với người vào trận và khán giả, giữ trong RAM đến khi xóa hoặc ngắt kết nối. Chỉ dùng ảnh được người trong ảnh đồng ý chia sẻ. Có thể bấm **Xóa ảnh** ở sảnh.

## Đồ họa và kiểm tra máy LAN

Nút góc phải hiển thị mức hiện tại ở sảnh và trong trận. Nếu chuột đang khóa trong trận, nhấn Esc để dùng nút. Mức Chuẩn giới hạn DPR ở 1,25 và dùng bóng tĩnh 2048². Nhẹ (LAN) dùng DPR 1, bóng 1024² và tắt bụi. Mỗi máy chọn độc lập. Game giới hạn tốc độ vẽ ở 60 FPS, tốc độ thực tế phụ thuộc thiết bị và trình duyệt.

F3 hiển thị GPU mà WebGL cung cấp, kích thước vùng vẽ, thời gian CPU trung bình từ đầu hàm draw đến khi gửi xong lệnh vẽ, số texture và chương trình shader. Thời gian CPU có thể bao gồm lúc chờ driver. Nếu có cảnh báo đỏ, bật tăng tốc đồ họa trong trình duyệt, khởi động lại trình duyệt rồi kiểm tra tên GPU. Nếu trình duyệt ẩn thông tin GPU, F3 chỉ hiện tên renderer chung.

Chạy `node lan-qa.mjs` với phòng dev trống để kiểm thử Solo và sáu trang Chrome trong cùng một phòng 3v3. Mỗi mức được đo trong 4,5 giây sau khi ổn định. File `qa-screenshots/lan-after.json` lưu FPS, CPU trung bình, draw calls cao nhất và số tài nguyên WebGL từng trang. Số texture là số đối tượng WebGL được Three.js quản lý, không đo dung lượng VRAM theo byte.

## Kiểm thử

Chạy `node human-qa.mjs` khi phòng trống để kiểm tra bàn tay, ném ghế, đấm gồng, ngã và tải ảnh trong Solo và 2v2. Ảnh lưu tại `qa-screenshots/human-*.png`. 

**F3** bật/tắt bảng hiệu năng ở góc trái. Khi chạy dev, bảng tự hiện và cập nhật mỗi giây. Ping đo thời gian khứ hồi WebSocket. Đứng yên sẽ thấy 0 input/s. Trong trận server gửi 40 snapshot/s, còn sảnh chỉ gửi khi có thay đổi.

Chạy `node perf.mjs after` khi server dev đang chạy và phòng trống để đo bằng Chrome 1280×720. Bài đo tạo khoảng 250 sự kiện chuột/giây trên tab chính, đo Solo và 2v2 trong 4 giây mỗi lượt, đo 1,9 giây khi mù. Phòng 2v2 có hai tab và hai kết nối WebSocket bổ sung. Các ảnh F3 và JSON lưu trong `qa-screenshots/`. Trường `p95` là thời gian khung hình phân vị 95 tính bằng ms. Trường `bytes` ước lượng dung lượng JSON nhận mỗi giây theo độ dài chuỗi, chưa tính header.

`npm run build` kiểm tra TypeScript cả server và client rồi đóng gói client vào `client/dist`. Trong khi server đang chạy và phòng trống, mở terminal khác chạy `npm test`. Bài test chạy mô phỏng 3v3 rồi dùng Playwright với Chrome cài sẵn để thử Solo và bốn trang 2v2. Đặt biến môi trường `URL_GAME` để thử URL LAN hoặc `BROWSER_GAME=msedge` để dùng Edge. Ảnh kiểm chứng nằm trong `qa-screenshots/`.

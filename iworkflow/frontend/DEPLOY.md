# Hướng dẫn deploy iWorkflow frontend

Tài liệu vận hành cho bản chính thức, chỉ xem dữ liệu `iw_prod`. Lệnh thường dùng:

```powershell
cd iworkflow\frontend
python deploy\deploy.py            # build -> upload -> restart -> kiểm tra (tự rollback nếu lỗi)
```

## 1. Kiến trúc

| Thành phần | Giá trị |
|---|---|
| Docker host | `10.118.11.114` (SSH user và mật khẩu nằm trong `secrets/docker.env`) |
| URL | `http://10.118.11.114:8092` (container lắng nghe cổng 3000, map ra 8092) |
| Container và image | `iw-frontend` / `iw-frontend:latest`, các bản cũ được giữ dưới tag `iw-frontend:prev-YYYYmmdd-HHMMSS` |
| Thư mục trên server | `~/iw-frontend/`, gồm `runtime.env` (cấu hình và mật khẩu) và `run.sh` (lệnh chạy container) |
| Database | PostgreSQL `10.118.29.21`, DB `iw_prod`, chỉ đọc |
| Đăng nhập | LDAPS tới DC `VNDC0101.apac.bridgestone.com:636`, cũng là DNS nội bộ `10.118.29.29` |

**Vì sao build image trên máy Windows rồi upload?** Docker trên server không pull được image từ Docker Hub (bị chặn, kể cả khi dùng proxy). Vì vậy script làm như sau:

1. `docker build` trên máy local.
2. `docker save` ra file `.tar`.
3. Upload file qua SFTP.
4. Trên server: `docker load`, rồi chạy `run.sh`.

**Vì sao cần `--dns 10.118.29.29`?** Server không phân giải được tên miền `apac.bridgestone.com`. Thiếu tham số này thì mọi lần đăng nhập và tra cứu phòng ban đều lỗi `EAI_AGAIN`. Khi đó sidebar mất nhóm "Phòng" và các quy trình rơi hết vào "Quy trình khác".

## 2. Chuẩn bị trên máy deploy (làm 1 lần)

- **Docker Desktop** đang chạy (`docker version` chạy được).
- **Python 3.10 trở lên** và `pip install paramiko`.
- **File `secrets/docker.env`** ở thư mục gốc repo. Thư mục này đã được gitignore, **không bao giờ commit**. Nội dung:
  ```env
  DOCKER_HOST=10.118.11.114
  SSH_PORT=22
  DOCKER_USER=localadmin
  DOCKER_PASSWORD=...
  APP_PORT=8092
  ```

## 3. Chuẩn bị trên server (chỉ làm lần đầu hoặc khi đổi server)

Script **không bao giờ ghi đè** `~/iw-frontend/runtime.env`. Nếu file này chưa có, hãy tạo thủ công trên server:

```bash
mkdir -p ~/iw-frontend && cd ~/iw-frontend
nano runtime.env        # dùng .env.example làm mẫu
chmod 600 runtime.env
```

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `IW_DATA_SOURCE` | ✔ | `prod` |
| `NEXT_PUBLIC_IW_DATA_SOURCE` | | `prod`. Giá trị này đã được bake sẵn khi build, ghi thêm ở đây cho thống nhất |
| `IW_DB_HOST`, `IW_DB_NAME`, `IW_DB_USER`, `IW_DB_PASSWORD` | ✔ | `10.118.29.21` / `iw_prod` / `iworkflow` / mật khẩu (lấy trong `pgpass.conf` của admin) |
| `IW_SESSION_SECRET` | ✔ | Chuỗi ngẫu nhiên, tối thiểu 32 ký tự. Sinh bằng: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. **Giữ nguyên giữa các lần deploy**: nếu đổi, mọi người dùng sẽ bị đăng xuất |
| `IW_LDAP_TLS_PIN` | ✔ (khi chứng chỉ DC còn hết hạn) | SHA-256 fingerprint của chứng chỉ DC, xem mục 7 |
| `IW_DEFAULT_USER` | | Không bắt buộc |
| `IW_LDAP_URL`, `IW_LDAP_BIND_DN`, `IW_LDAP_BIND_PASSWORD` | | Để trống thì dùng giá trị trong bảng `ht_tham_so` (giống iWorkflow cũ) |

Mỗi lần deploy, script kiểm tra các biến bắt buộc đã có trong file chưa. Script chỉ đọc **tên** biến, không đọc giá trị.

## 4. Kiểm tra trước khi deploy

```powershell
cd iworkflow\frontend
npx tsc --noEmit
npm run lint
npm run test:auth; npm run test:working-standard; npm run test:operational-request; npm run test:uniform-request; npm run test:laptop-takeout
```

Nên commit trước khi deploy. Nếu working tree còn thay đổi chưa commit, script sẽ cảnh báo và gắn nhãn revision `<sha>-dirty` vào image.

## 5. Deploy

```powershell
cd iworkflow\frontend
python deploy\deploy.py
```

Các bước script thực hiện:

1. `docker build` image `iw-frontend:latest`, gắn label `iw.revision=<git sha>`.
2. SSH vào server, kiểm tra `runtime.env`.
3. `docker save` rồi upload (khoảng 75 MB) lên `~/iw-frontend/image.tar`.
4. Tag image đang chạy thành `prev-<thời gian>`, sau đó `docker load` image mới và xoá file tar.
5. Ghi lại `~/iw-frontend/run.sh` (có `--dns`) và chạy nó để tạo lại container.
6. Kiểm tra 4 điểm:
   - `/login` trả về 200.
   - `/api/me` trả về 401 khi chưa đăng nhập.
   - Múi giờ trong container là UTC+7 (offset `-420`).
   - Kết nối được tới DC cổng 636.
7. Nếu bước 6 lỗi, script **tự rollback** về image `prev-*` vừa tag. Nếu thành công, script giữ lại 3 image `prev-*` gần nhất và dọn các image cũ hơn.

Các tuỳ chọn khác:

```powershell
python deploy\deploy.py --skip-build      # deploy lại image đã build sẵn ở local
python deploy\deploy.py --status          # trạng thái container, danh sách image, chạy lại 4 bước kiểm tra
python deploy\deploy.py --logs 100        # 100 dòng log cuối của container
python deploy\deploy.py --rollback        # quay về image prev-* mới nhất
python deploy\deploy.py --rollback prev-20261202-1144
```

**Kiểm tra thủ công sau khi deploy** (mở trình duyệt, bấm Ctrl+F5 để bỏ cache):

- Đăng nhập bằng tài khoản AD. Hạn chế nhập sai mật khẩu, vì AD sẽ khoá tài khoản sau nhiều lần sai.
- Sidebar có đủ các nhóm "Bạn", "Phòng" và "Quy trình khác". Nếu thiếu nhóm "Phòng", xem lỗi DNS ở mục 7.
- Mở một hồ sơ 4M: giờ "Khởi tạo" phải khớp với giờ thực tế (không lệch 7 tiếng).
- Không còn hiện nút chuyển "Demo".

## 6. Làm thủ công (khi không dùng được script)

```powershell
# Trên máy local
cd iworkflow\frontend
docker build -t iw-frontend:latest .
docker save -o $env:TEMP\iw-frontend-image.tar iw-frontend:latest
scp $env:TEMP\iw-frontend-image.tar localadmin@10.118.11.114:iw-frontend/image.tar
```

```bash
# Trên server
docker tag iw-frontend:latest iw-frontend:prev-$(date +%Y%m%d-%H%M%S)
docker load -i ~/iw-frontend/image.tar && rm ~/iw-frontend/image.tar
~/iw-frontend/run.sh                 # hoặc: ~/iw-frontend/run.sh prev-20261202-1144 để chạy một bản cũ
```

`run.sh` hiện tại, do script sinh ra:

```sh
docker rm -f iw-frontend >/dev/null 2>&1 || true
docker run -d --name iw-frontend --restart unless-stopped -p 8092:3000 --dns 10.118.29.29 \
  --env-file "$HOME/iw-frontend/runtime.env" "iw-frontend:${1:-latest}"
```

## 7. Xử lý sự cố

| Triệu chứng | Nguyên nhân / cách xử lý |
|---|---|
| Đăng nhập báo lỗi kết nối, log có `EAI_AGAIN`, hoặc `[me] department lookup failed`, hoặc sidebar mất nhóm "Phòng" | Container chạy thiếu `--dns 10.118.29.29`. Chạy lại bằng `run.sh` hoặc bằng script. Kiểm tra: `docker inspect iw-frontend --format '{{.HostConfig.Dns}}'` |
| Giờ hiển thị lệch 7 tiếng | Image được build từ Dockerfile thiếu `ENV TZ=Asia/Ho_Chi_Minh`. Kiểm tra: `docker exec iw-frontend node -e "console.log(new Date().getTimezoneOffset())"` phải ra `-420` |
| Log có `chứng chỉ không hợp lệ ... nhưng khớp fingerprint đã pin` | Bình thường. Chứng chỉ của DC đã hết hạn từ 2021 và đang được tin qua `IW_LDAP_TLS_PIN` |
| Đăng nhập báo `Chứng chỉ LDAPS không được tin cậy` | IT đã thay chứng chỉ DC nên pin cũ không còn khớp. Lấy fingerprint mới bằng `openssl s_client -connect VNDC0101.apac.bridgestone.com:636 </dev/null 2>/dev/null \| openssl x509 -noout -fingerprint -sha256`, cập nhật `IW_LDAP_TLS_PIN` trong `runtime.env`, rồi chạy `~/iw-frontend/run.sh`. Nếu IT cấp chứng chỉ hợp lệ thì nên chuyển sang dùng `IW_LDAP_CA_FILE` |
| Người dùng bị báo "thử lại sau" khi đăng nhập | App tự khoá đăng nhập tạm thời: 5 lần sai cho mỗi user hoặc 30 lần cho mỗi IP, trong 15 phút. Chờ hết thời gian hoặc restart container. Riêng tài khoản bị khoá trên AD thì phải nhờ IT mở |
| Bị đăng xuất hàng loạt sau khi deploy | `IW_SESSION_SECRET` đã bị đổi. Hãy giữ giá trị cố định |
| `docker build` lỗi pull `node:22-alpine` trên máy local | Kiểm tra mạng hoặc proxy của Docker Desktop. **Không** build trên server được |
| Trình duyệt vẫn hiện giao diện cũ | Bấm Ctrl+F5 |
| Script báo `runtime.env ... missing` | Bổ sung biến còn thiếu theo mục 3 |

## 8. Giới hạn hiện tại

- **Chưa có reverse proxy.** Cổng 8092 đang mở trực tiếp và chạy HTTP, nên:
  - Cookie không có cờ `Secure`.
  - Bộ đếm khoá đăng nhập theo IP không biết IP thật của người dùng.
  - Khi đặt nginx phía trước, xem cấu hình mẫu trong [README.md](./README.md#deployment-official-view-only). Proxy phải ghi đè `X-Forwarded-For` và gửi `X-Forwarded-Proto`.
- **Chỉ chạy 1 instance.** Bộ đếm đăng nhập và cache nằm trong RAM, nên không scale ngang được.
- Restart container sẽ xoá cache: dữ liệu `iw_prod` (5 phút), danh bạ AD (1 giờ) và bộ đếm khoá đăng nhập.

## 9. Quy ước trên server

`~/iw-frontend/` chỉ chứa `runtime.env` và `run.sh`. Server không cần mã nguồn vì image được build ở máy local. Các bản cũ để rollback được giữ dưới dạng image `iw-frontend:prev-*`, không giữ dưới dạng thư mục.

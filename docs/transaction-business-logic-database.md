# Transaction: nghiệp vụ và thiết kế database

> Trạng thái: đặc tả nghiệp vụ đã được duyệt và triển khai. Mục 7 ghi lại các quyết định và hợp đồng API thực tế; các mục đề xuất hoặc câu hỏi bên dưới được hiểu theo mục 7.

## 1. Mục tiêu và phạm vi

- Hai vợ chồng dùng chung một sổ giao dịch. Người nhập được ghi nhận, nhưng dữ liệu không tự chia thành sổ riêng theo người nhập.
- Ghi nhận thu nhập, chi tiêu, đầu tư và tiết kiệm bằng VND.
- Tạo nhãn để phân loại giao dịch; đặc biệt có thể tạo thêm các nhãn đầu tư và tiết kiệm riêng.
- Xem tổng thu nhập và tổng chi tiêu theo tháng, mặc định là tháng hiện tại.
- Giữ mô hình đơn giản, có thể mở rộng về sau.

Chưa quản lý ví/tài khoản, số dư, chuyển tiền giữa các ví, kỳ hạn hoặc lãi suất; chưa theo dõi việc trả khoản vay, giao dịch định kỳ, hóa đơn đính kèm hay lịch sử thay đổi. Việc một giao dịch được đưa vào sổ chung không tự xác định chính sách phân quyền cụ thể.

## 2. Loại giao dịch và nhãn

| Loại (`type`) | Ý nghĩa                               | Ví dụ nhãn                      | Chiều tiền cho phép |
| ------------- | ------------------------------------- | ------------------------------- | ------------------- |
| `income`      | Thu nhập                              | Lương, Thưởng                   | `in`                |
| `expense`     | Chi tiêu                              | Ăn uống, Điện, Nước, Cho An vay | `out`               |
| `investment`  | Tiền đưa vào hoặc nhận về từ đầu tư   | Vàng, Chứng khoán               | `out` hoặc `in`     |
| `savings`     | Tiền gửi vào hoặc rút ra từ tiết kiệm | Sổ tiết kiệm A                  | `out` hoặc `in`     |

- `in`: nhận tiền; `out`: đưa tiền ra.
- Cho vay được ghi là `expense`, dùng nhãn phù hợp. Phiên bản này không theo dõi người vay, nợ còn lại hay các lần trả nợ.
- Nhãn thuộc đúng một loại. Mỗi giao dịch có đúng một nhãn; loại của giao dịch được xác định qua nhãn đó.
- Với đầu tư và tiết kiệm, cùng một nhãn có thể dùng cho nhiều lần đưa tiền vào và nhận tiền về. Nhãn chỉ giúp nhóm giao dịch; nó chưa phải hợp đồng đầu tư hoặc sổ tiết kiệm với số dư, lãi suất hay kỳ hạn.
- Đề xuất: không cho đổi loại của nhãn sau khi đã có giao dịch sử dụng, để tránh thay đổi ý nghĩa và báo cáo của giao dịch cũ. Đổi tên nhãn sẽ thay đổi tên hiển thị của các giao dịch đã gắn nhãn đó.

## 3. Báo cáo tháng

- Mặc định chọn tháng hiện tại theo múi giờ nghiệp vụ; phạm vi từ ngày 1 đến hết ngày cuối tháng, dựa trên `transaction_date`, không phải ngày nhập.
- Tổng thu = tổng `amount` của giao dịch có loại `income` trong tháng.
- Tổng chi = tổng `amount` của giao dịch có loại `expense` trong tháng, bao gồm cho vay.
- `investment` và `savings`, dù tiền đi vào hay đi ra, không cộng vào hai tổng này.
- Nếu không có giao dịch phù hợp, tổng tương ứng bằng 0.
- Đề xuất kỹ thuật: truy vấn từ ngày đầu tháng **bao gồm** đến ngày đầu tháng kế tiếp **không bao gồm**, tránh phụ thuộc độ dài tháng.

### Ví dụ

| Ngày       | Nhãn       | Loại         | Chiều | Số tiền VND |
| ---------- | ---------- | ------------ | ----- | ----------: |
| 05/03/2026 | Lương      | `income`     | `in`  |  20.000.000 |
| 06/03/2026 | Ăn uống    | `expense`    | `out` |     500.000 |
| 10/03/2026 | Sổ A       | `savings`    | `out` |   5.000.000 |
| 15/03/2026 | Vàng       | `investment` | `out` |   3.000.000 |
| 20/03/2026 | Sổ A       | `savings`    | `in`  |   1.000.000 |
| 25/03/2026 | Cho An vay | `expense`    | `out` |   2.000.000 |

Báo cáo tháng 03/2026: **thu 20.000.000 VND**, **chi 2.500.000 VND**. Các giao dịch Vàng và Sổ A không nằm trong hai tổng này.

## 4. Thiết kế database đề xuất

PostgreSQL; tên bảng và cột dùng `snake_case`. Sơ đồ quan hệ:

```text
auth_users 1 ──── N transactions N ──── 1 transaction_labels
```

### 4.1. `transaction_labels`

| Cột          | Kiểu PostgreSQL | Ràng buộc / ý nghĩa                                                |
| ------------ | --------------- | ------------------------------------------------------------------ |
| `id`         | `integer`       | Primary key, generated identity                                    |
| `name`       | `text`          | `NOT NULL`, tên sau khi bỏ khoảng trắng không được rỗng            |
| `type`       | `text`          | `NOT NULL`; một trong `income`, `expense`, `investment`, `savings` |
| `created_at` | `timestamptz`   | `NOT NULL`, mặc định thời điểm tạo                                 |
| `updated_at` | `timestamptz`   | `NOT NULL`, cập nhật khi sửa                                       |

Đề xuất dùng `text` kèm `CHECK` thay vì PostgreSQL enum để thuận tiện mở rộng. Quy tắc tên trùng, đổi tên và xóa nhãn cần được chốt trước khi triển khai; việc đổi loại nhãn đã dùng được đề xuất hạn chế như mục 2.

### 4.2. `transactions`

| Cột                | Kiểu PostgreSQL | Ràng buộc / ý nghĩa                                     |
| ------------------ | --------------- | ------------------------------------------------------- |
| `id`               | `integer`       | Primary key, generated identity                         |
| `label_id`         | `integer`       | `NOT NULL`, foreign key tới `transaction_labels.id`     |
| `direction`        | `text`          | `NOT NULL`; `in` hoặc `out`                             |
| `amount`           | `bigint`        | `NOT NULL`, lớn hơn 0; đơn vị VND, không dùng số thực   |
| `transaction_date` | `date`          | `NOT NULL`, ngày thực tế phát sinh                      |
| `note`             | `text`          | Có thể `NULL`                                           |
| `created_by`       | `integer`       | `NOT NULL`, foreign key tới `auth_users.id`; người nhập |
| `created_at`       | `timestamptz`   | `NOT NULL`, mặc định thời điểm tạo                      |
| `updated_at`       | `timestamptz`   | `NOT NULL`, cập nhật khi sửa                            |

- Đề xuất foreign key `ON DELETE RESTRICT` cho nhãn và người tạo để không vô tình xóa giao dịch lịch sử.
- Các `CHECK` tại bảng kiểm tra số tiền, giá trị loại và chiều. Tính hợp lệ của **cặp loại nhãn + chiều** là quy tắc liên bảng: cần được kiểm tra an toàn khi tạo/sửa giao dịch và khi sửa loại nhãn; `CHECK` thông thường trên một bảng không đủ. Cơ chế bảo đảm cụ thể cần chốt khi triển khai.
- Đề xuất index `transactions(transaction_date)` cho truy vấn tháng và `transactions(label_id)` cho liên kết nhãn. Xem xét thêm index `created_by` theo nhu cầu tra cứu hoặc xử lý foreign key; không thêm index chỉ vì dự đoán chưa có căn cứ.
- `bigint` trong PostgreSQL có thể vượt phạm vi số nguyên an toàn của JavaScript; khi thiết kế API cần quy định cách truyền và xử lý số tiền chính xác, không ép sang `number` một cách thiếu kiểm tra.
- Timestamps nên dùng cơ chế cập nhật `updated_at` hiện có của dự án.

## 5. Khả năng mở rộng

- Hóa đơn: sau này có thể thêm bảng tệp đính kèm tham chiếu `transactions.id`; chưa lưu tệp hoặc metadata hóa đơn trong phiên bản này.
- Có thể bổ sung chi tiết đầu tư, tiết kiệm hoặc khoản vay về sau. Không coi tổng tiền đi vào/trở về theo nhãn là giá trị tài sản hay lãi/lỗ chính xác khi chưa có nghiệp vụ tương ứng.
- Việc mở rộng loại giao dịch, tiền tệ, quyền truy cập hoặc cách sửa/xóa cần được thiết kế riêng; tài liệu này không mặc định hỗ trợ những chức năng đó.

## 6. Các điểm cần review trước khi triển khai

1. **Múi giờ:** đề xuất dùng `Asia/Ho_Chi_Minh` để xác định tháng hiện tại. Ngày phát sinh vẫn là `date`, không quy đổi múi giờ.
2. **Vòng đời nhãn:** có cho phép tên trùng trong cùng loại không? Có cho đổi tên hoặc xóa nhãn đã được sử dụng không? Đề xuất không xóa nhãn đang được dùng.
3. **Sửa/xóa giao dịch:** cần xác nhận có cho sửa hoặc xóa trong phiên bản đầu không; hiện chưa yêu cầu lưu lịch sử thay đổi.
4. **Đầu tư/tiết kiệm:** phiên bản đầu chỉ ghi giao dịch theo nhãn; có cần hiển thị thêm tổng tiền vào/ra theo từng nhãn hay chỉ cần lưu và xem danh sách?
5. **Phân quyền:** chốt quyền đọc/ghi sổ chung và quản lý nhãn theo hệ thống permission hiện có trước khi thiết kế API.

## 7. Quyết định triển khai và hợp đồng API

- Mặc định tháng hiện tại theo `Asia/Ho_Chi_Minh`; truy vấn dùng khoảng ngày đầu tháng bao gồm đến ngày đầu tháng sau không bao gồm, và giới hạn tháng `0001-01` đến `9998-12`; ngày giao dịch trong `0001-01-01` đến `9998-12-31`.
- Tên nhãn được trim khi ghi; tính duy nhất trong cùng loại theo `lower(btrim(name))` của PostgreSQL với collation database (không gộp dấu hay chuẩn hóa Unicode). Được đổi tên; không xóa hoặc đổi loại khi có giao dịch tham chiếu. Có thể sửa và xóa giao dịch, không lưu lịch sử.
- `transactions.label_type` là cột nội bộ được trigger lấy từ nhãn, không phải đầu vào API. Foreign key tổng hợp `(label_id, label_type)` cùng khóa hàng, `RESTRICT` và check chiều bảo vệ quy tắc khi các giao dịch đồng thời tạo/sửa hoặc loại nhãn thay đổi.
- `ledger.read` cho phép đọc nhãn, giao dịch, tổng; `ledger.write` cho phép quản lý nhãn và giao dịch nhưng không ngầm cho quyền đọc. Preset `customer` có cả hai quyền, `manager` có quyền ghi và wildcard đọc, `admin` có wildcard quản trị. Không suy diễn quyền từ `relationship` hay tên vai trò trong handler.
- Sau triển khai, chạy `make -C apps/api db-migrate` và cân nhắc `make -C apps/api db-seed` để đồng bộ quyền/preset; seed thay thế các grant của preset nên cần xem xét thay đổi cấu hình vai trò hiện có trước khi chạy. Người dùng cần refresh/đăng nhập lại để access token có quyền mới. Không reset database có dữ liệu.
- `make -C apps/api db-types` sinh `apps/api/src/database/db.d.ts` từ schema `public`; frontend types được sinh bằng `bun run --cwd apps/web api:generate <đường-dẫn-openapi>`.

### JSON API

Tất cả endpoint cần access token và prefix `/v1/ledger`. Thành công có envelope `{ "error": false, "message": "OK", "data": ... }` (DELETE trả `{ "error": false, "message": "Deleted" }`); lỗi có `{ "error": true, "statusCode": số, "message": chuỗi }` và lỗi xung đột nhãn có `code` ổn định. `POST` trả 201; đọc, cập nhật và xóa trả 200; có 400, 401, 403, 404 và 409 theo tình huống.

| Phương thức / đường dẫn           | Quyền          | Nội dung                                                             |
| --------------------------------- | -------------- | -------------------------------------------------------------------- |
| `GET /labels`                     | `ledger.read`  | Danh sách `{ id, name, type }`.                                      |
| `POST /labels`                    | `ledger.write` | Tạo bằng `{ name, type }`; trả nhãn.                                 |
| `PUT /labels/:id`                 | `ledger.write` | Thay cả `{ name, type }`; trả nhãn.                                  |
| `DELETE /labels/:id`              | `ledger.write` | Chỉ xóa nhãn chưa dùng.                                              |
| `GET /transactions?month=YYYY-MM` | `ledger.read`  | Danh sách trong tháng; bỏ month để dùng tháng hiện tại tại Việt Nam. |
| `POST /transactions`              | `ledger.write` | Tạo giao dịch; người tạo lấy từ access token.                        |
| `PUT /transactions/:id`           | `ledger.write` | Thay nội dung giao dịch, giữ người tạo ban đầu.                      |
| `DELETE /transactions/:id`        | `ledger.write` | Xóa giao dịch.                                                       |
| `GET /summary?month=YYYY-MM`      | `ledger.read`  | Trả `{ month, income, expense }`, mặc định tháng hiện tại.           |

Body giao dịch là `{ label_id: integer, direction: "in" | "out", amount: string, transaction_date: "YYYY-MM-DD", note: string | null }`. Số tiền là chuỗi thập phân nguyên dương, tối đa `9223372036854775807`, không dấu, không số 0 dẫn đầu; `amount` trả về cũng là chuỗi. Tổng có thể lớn hơn bigint và luôn là chuỗi thập phân chính xác. Giao dịch trả về thêm `id`, `label_name`, `type` (từ nhãn) và `created_by`. Lỗi tên trùng có `code: LABEL_NAME_EXISTS`; nhãn đang dùng hoặc không tồn tại có `code: LABEL_IN_USE_OR_NOT_FOUND`; chiều không hợp lệ có `code: INVALID_LABEL_DIRECTION`.

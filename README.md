# Facebook Reel Date Checker

Ứng dụng web chạy **100% trên trình duyệt** (React + TypeScript + Vite) giúp phân tích mã nguồn HTML (`Ctrl + U`) của trang Facebook Reel để tìm chính xác **ngày và giờ đăng video** theo múi giờ Việt Nam (`GMT+7`, `Asia/Ho_Chi_Minh`). Không cần đăng nhập Facebook, không dùng API, không gửi dữ liệu lên server.

---

## Tính năng nổi bật & Quyền riêng tư

- **Xử lý hoàn toàn cục bộ (client-side):** Toàn bộ mã nguồn bạn dán vào được phân tích ngay trong trình duyệt, không truyền qua mạng, không cần đăng nhập và không lưu trữ dữ liệu.
- **Hiệu năng cao với Web Worker:** Tách tác vụ phân tích sang luồng nền (`parser.worker.ts`) kèm cơ chế fallback tự động trên main thread để tránh treo giao diện khi dán mã nguồn HTML dung lượng lớn (nhiều MB).
- **Nhận diện thông minh & chính xác:** Tự động duyệt khối `<script type="application/json">` / `application/ld+json`, hỗ trợ JSON thuần, JSON bị escape (`\"`, `\\\"`, `&quot;`, `\u0022`), thẻ `<meta>` HTML, timestamp giây/mili giây và chuỗi ISO-8601.
- **Không bịa dữ liệu:** Khi mã nguồn không chứa timestamp hợp lệ, ứng dụng báo lỗi rõ ràng kèm hướng dẫn kiểm tra lại thay vì hiển thị ngày giả.
- **Bảng đối chiếu chi tiết & sao chép nhanh:** Hiển thị bảng các mốc thời gian tìm thấy (tự chuyển dạng thẻ trên màn hình nhỏ), giải thích chênh lệch giữa `publish_time` và `creation_time`, nút sao chép báo cáo kết quả và sao chép Reel ID.
- **Dữ liệu mẫu tích hợp sẵn:** Nút **Thử dữ liệu mẫu** giúp kiểm thử ngay luồng phân tích mà không cần chuẩn bị mã nguồn Reel trước.

---

## Công nghệ sử dụng & Yêu cầu hệ thống

### Công nghệ chính
- **React 18** + **TypeScript 5.7**
- **Vite 6** (build & dev server)
- **Vitest 2** (unit testing)
- **lucide-react** (bộ icon giao diện)
- **Web Workers** & `Intl.DateTimeFormat` (`timeZone: 'Asia/Ho_Chi_Minh'`, `hourCycle: 'h23'`)

### Yêu cầu hệ thống
- **Node.js** >= 18.x
- **npm** >= 9.x (khuyến nghị bản đi kèm Node.js)

---

## Cài đặt & Câu lệnh

Tất cả câu lệnh dưới đây khớp với mục `scripts` trong [`package.json`](./package.json):

```bash
# 1. Cài đặt dependencies
npm install

# 2. Chạy server phát triển (development)
npm run dev

# 3. Kiểm tra kiểu TypeScript (không xuất file)
npm run typecheck

# 4. Chạy bộ unit test (Vitest)
npm test

# 5. Build bản production ra thư mục dist/
npm run build

# 6. Xem trước bản build production
npm run preview
```

> Lưu ý trên Windows PowerShell: nếu chính sách thực thi script chặn `npm`, bạn có thể thay bằng `npm.cmd` (ví dụ `npm.cmd install`, `npm.cmd test`, `npm.cmd run build`).

---

## Cấu trúc thư mục dự án

```text
FB_Reel_Date_Checker/
├── index.html                        # Trang HTML gốc (lang="vi", font Be Vietnam Pro & JetBrains Mono)
├── package.json                      # Dependencies & scripts (dev, build, preview, test, typecheck)
├── package-lock.json                 # Khóa phiên bản package
├── tsconfig.json                     # Cấu hình TypeScript gốc (project references)
├── tsconfig.app.json                 # Cấu hình TypeScript cho mã nguồn ứng dụng (src/)
├── tsconfig.node.json                # Cấu hình TypeScript cho file cấu hình Vite / Vitest
├── vite.config.ts                    # Cấu hình Vite với @vitejs/plugin-react
├── vitest.config.ts                  # Cấu hình Vitest (environment: node)
└── src/
    ├── main.tsx                      # Điểm khởi chạy React, nạp App và index.css
    ├── App.tsx                       # Component chính điều phối state, Web Worker và fallback
    ├── index.css                     # Hệ thống style hiện đại, responsive (desktop & mobile)
    ├── vite-env.d.ts                 # Khai báo kiểu client của Vite (CSS/worker imports)
    ├── components/
    │   ├── Header.tsx                # Thanh tiêu đề thương hiệu & nhãn quyền riêng tư
    │   ├── SourceForm.tsx            # Biểu mẫu dán mã nguồn, đếm dung lượng, nút mẫu / kiểm tra / xóa
    │   ├── ResultCard.tsx            # Thẻ hiển thị kết quả chính, thông tin phụ, cảnh báo & trạng thái lỗi
    │   ├── TimestampTable.tsx        # Bảng chi tiết các mốc thời gian (responsive container query)
    │   ├── CopyActionButton.tsx      # Nút sao chép có thông báo trạng thái & hỗ trợ trình đọc màn hình
    │   ├── UsageGuide.tsx            # Hướng dẫn sử dụng nhanh 3 bước
    │   └── Footer.tsx                # Chân trang nhấn mạnh cam kết không gửi / không lưu dữ liệu
    ├── lib/
    │   ├── types.ts                  # Định nghĩa kiểu dữ liệu dùng chung (ParsedTimestampEntry, ReelParseResult...)
    │   ├── dateFormatter.ts          # Định dạng giờ Việt Nam (GMT+7), giải thích chênh lệch & tạo báo cáo copy
    │   ├── timestampParser.ts        # Bộ phân tích mã nguồn Reel (JSON, regex tuyến tính, Reel ID, phân loại lỗi)
    │   └── __tests__/
    │       └── parser.test.ts        # Bộ 20 unit test kiểm tra parser, formatter, edge case & hiệu năng 5MB
    ├── utils/
    │   ├── clipboard.ts              # Hàm copy vào clipboard (kèm fallback execCommand) & format dung lượng O(1)
    │   └── sampleData.ts             # Mã nguồn HTML Facebook Reel mẫu dùng cho nút "Thử dữ liệu mẫu"
    └── workers/
        └── parser.worker.ts          # Web Worker chạy parseReelSource ở luồng nền
```

---

## Hướng dẫn sử dụng nhanh

1. Mở video Facebook Reel cần kiểm tra trên trình duyệt máy tính và nhấn **`Ctrl` + `U`** để mở trang mã nguồn (View Source).
2. Nhấn **`Ctrl` + `A`** rồi **`Ctrl` + `C`** để sao chép toàn bộ mã nguồn HTML.
3. Dán vào ô nhập liệu trên ứng dụng và nhấn **KIỂM TRA NGÀY ĐĂNG** để xem kết quả.

---

## Quy tắc ưu tiên & định dạng Timestamp hỗ trợ

### Thứ tự ưu tiên trường dữ liệu
Khi mã nguồn chứa nhiều mốc thời gian khác nhau, hệ thống sắp xếp và chọn mốc chính theo thứ tự độ tin cậy giảm dần:

| Ưu tiên | Trường dữ liệu | Ý nghĩa |
| :---: | :--- | :--- |
| 1 | `post_context.publish_time` | Thời điểm xuất bản chính trong ngữ cảnh bài đăng (độ tin cậy cao nhất) |
| 2 | `publish_time` | Thời điểm xuất bản độc lập (không nằm trong `post_context`) |
| 3 | `creation_time` | Thời điểm Facebook tạo/ghi nhận bản ghi nội dung |
| 4 | `datePublished` | Ngày xuất bản theo metadata / Schema.org (`ld+json`, thẻ `<meta>`) |
| 5 | `created_time`, `published_time`, `video_publish_time`, `uploadDate` | Các trường timestamp liên quan khác |

Các bản ghi trùng `(field, unixSeconds)` được tự động loại bỏ trùng lặp; các giá trị khác nhau đều được giữ lại trong bảng chi tiết để đối chiếu.

### Định dạng được hỗ trợ
- **Unix timestamp giây** (10 chữ số, khoảng hợp lệ 2008–2035), dạng số hoặc chuỗi (`"1707313751"`).
- **Unix timestamp mili giây** (13 chữ số, ví dụ `1707313751000`).
- **Chuỗi ISO-8601** (ví dụ `2024-02-07T13:49:11Z`, `2024-02-07T20:49:11+07:00`).
- **Nhiều kiểu đóng gói mã nguồn:** JSON thuần, `<script type="application/json">`, `<script type="application/ld+json">`, JSON bị escape 1–2 lớp (`\"`, `\\\"`), thực thể HTML (`&quot;`), chuỗi Unicode (`\u0022`) và thẻ `<meta>` HTML.
- **Trích xuất Reel ID (10–22 chữ số):** từ `reel_id`, `video_id`, `videoId`, `content_id`, đường dẫn `/reel/...`, `fb://reel/...`, `og:url` và `canonical`.

### Kết quả kỳ vọng với dữ liệu mẫu kiểm thử

Dữ liệu mẫu có sẵn trong [`src/utils/sampleData.ts`](./src/utils/sampleData.ts) chứa:
- `post_context.publish_time`: `1707313751`
- `creation_time`: `1707313757`
- `reel_id`: `1065177128093176`

Kết quả hiển thị (theo múi giờ Việt Nam):
- **Ngày đăng:** `07/02/2024`
- **Giờ đăng:** `20:49:11`
- **Múi giờ:** `GMT+7 (Việt Nam)`
- **Timestamp gốc:** `1707313751` (giây)
- **Thời gian tạo nội dung:** `20:49:17` (`07/02/2024`)
- **Chênh lệch:** `6 giây` (giữ nguyên cả hai mốc gốc và hiển thị giải thích sự khác biệt giữa thời điểm tạo và thời điểm xuất bản)
- **Reel ID:** `1065177128093176`

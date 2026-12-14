# Cấu hình Firebase cho Phú Giáo

Các file trong thư mục này chỉ chuẩn bị cấu hình. Sửa file hoặc triển khai giao diện lên Render **chưa tự Publish Firestore Rules** và chưa thay đổi dữ liệu đang có.

## Quyền truy cập

| Dữ liệu | Chưa đăng nhập / tài khoản thường | UID quản trị được cấp quyền |
| --- | --- | --- |
| `trainingTeachers`, `trainingVehicles` | Đọc danh mục để lập phiếu | Đọc, thêm, sửa, xóa |
| `evaluations` | Tạo phiếu mới hợp lệ. Đọc khi dự án bật chế độ xem trực tiếp | Tạo, đọc, sửa, xóa |
| Collection khác và các đường dẫn con | Từ chối | Từ chối |

Nội dung tạo phiếu kiểm tra tên giáo viên, học viên, hạng xe, loại đánh giá, ngày và hai thời điểm do server cấp. Sửa danh mục giữ nguyên thời điểm tạo nếu có và cập nhật `updatedAt`. Phiếu đã sửa giữ mã, hạng xe, loại phiếu và thời điểm tạo. Firebase xác thực `updatedBy` và `updatedAt` cho lần sửa gần nhất.

Mặc định, quyền đọc, sửa và xóa phiếu dành cho quản trị. Firestore dùng Rules đã Publish trên Firebase. [Firebase giải thích cơ chế Rules](https://firebase.google.com/docs/firestore/security/get-started).

## Mở xem trực tiếp trên đường dẫn cũ

Khi trung tâm muốn công bố hồ sơ hiện có, Publish Rules trong thư mục này rồi dùng Firebase Console để tạo document `archiveSettings/legacyView` với trường Boolean `publicRead` bằng `true`. Người mở đúng đường dẫn cũ sẽ thấy danh sách và chi tiết phiếu mà không cần đăng nhập. Quyền sửa và xóa vẫn yêu cầu phiên được cấp quyền.

Chế độ này cấp quyền đọc toàn bộ collection `evaluations`, kể cả qua API Firebase. Hồ sơ có thể chứa tên học viên, kết quả và nhận xét. Đặt `publicRead` bằng `false` để tắt quyền xem công khai.

## Cấp liên kết quản trị riêng

1. Kiểm tra UID của quản trị viên trong **Firebase → Authentication → Users** của project `webdanhgia-3417e`. UID phải có trong `adminUids` của `firestore.rules` và trong `VITE_FIREBASE_ADMIN_UIDS` nếu biến này được đặt trực tiếp trên Render. Bản build lấy UID từ Rules trong Git khi biến này trống.
2. Kiểm tra bản `firestore.rules` có cùng UID đã được **Publish** trong **Firestore Database → Rules**. Khi đổi biến môi trường trên Render, chọn **Save, rebuild, and deploy** để đưa cấu hình mới vào bản build.
3. Trên máy tin cậy của người quản lý Firebase, cấu hình [Application Default Credentials](https://firebase.google.com/docs/admin/setup). Nếu dùng danh tính Google để ký từ xa, đặt `FIREBASE_ADMIN_SERVICE_ACCOUNT_ID` là email của tài khoản dịch vụ và bảo đảm danh tính hiện tại có quyền đọc Firebase Authentication và ký bằng tài khoản dịch vụ đó. [Quyền ký token Firebase](https://firebase.google.com/docs/auth/admin/create-custom-tokens).
4. Chạy `npm run admin:link` trong thư mục dự án. Nếu có nhiều UID, chỉ định một UID bằng `npm run admin:link -- UID`. Lệnh in liên kết riêng cho người quản trị mở trên trình duyệt cần dùng. Trao liên kết trực tiếp qua kênh riêng.
5. Mở liên kết để vào thẳng danh sách phiếu đã lưu. Trang đổi mã lấy phiên Firebase và xóa mã khỏi thanh địa chỉ. Trên trình duyệt đó, bạn có thể đánh dấu địa chỉ sau khi mã đã biến mất và dùng lại trong phiên đã cấp quyền. Để mở trên thiết bị mới, hoặc sau khi kết thúc phiên hay xóa dữ liệu web, dùng một liên kết còn hiệu lực.

Liên kết chứa mã có thời hạn tối đa một giờ. Người giữ liên kết trong thời hạn đó có thể mở phiên quản trị, vì vậy chỉ trao riêng cho người được cấp quyền. Để ngừng quyền của một UID, xóa UID khỏi Rules rồi Publish và đồng bộ cấu hình Render. [Cách Firebase xác thực token riêng](https://firebase.google.com/docs/auth/web/custom-auth).

## Publish bằng CLI nếu bạn tự chọn

Thực hiện từ thư mục gốc dự án, sau khi kiểm tra đúng UID và project:

```powershell
npx firebase login
npx firebase deploy --only firestore:rules --config firebase/firebase.json --project YOUR_FIREBASE_PROJECT_ID
```

`YOUR_FIREBASE_PROJECT_ID` phải được thay bằng project thật của website. Lệnh này chỉ Publish Rules, không triển khai giao diện và không xóa các phiếu. Các bước trong tài liệu không được tác nhân tự chạy trên cloud.

## Kiểm tra Rules tại máy

Yêu cầu Node.js, dependencies của dự án và Java 21 trở lên. Trên máy này có thể dùng Java đi kèm Android Studio:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
npx firebase emulators:exec --only firestore --config firebase/firebase.test.json --project demo-phieu-danh-gia "node scripts/rules-tests.mjs"
```

Test dùng project `demo-phieu-danh-gia` và Firestore emulator tại `127.0.0.1:8088`. Script từ chối host ngoài localhost, không dùng project thật; fixture chỉ được xóa trong emulator. UID quản trị giả chỉ thay trong bộ nhớ test, không ghi vào file Rules. Test kiểm tra placeholder, đọc công khai danh mục, cấm toàn bộ ghi của người thường, CRUD quản trị, schema/timestamp, dữ liệu phiếu riêng tư, tạo phiếu không đăng nhập và chặn đường dẫn lồng. Test cũng chạy helper xóa thật của ứng dụng: giữ nguyên mã lỗi Firebase, từ chối ID sai và kết thúc chờ sau 15 giây khi SDK mất mạng; yêu cầu đang chờ được kiểm tra tiếp sau khi kết nối lại. [Hướng dẫn kiểm thử Rules chính thức](https://firebase.google.com/docs/rules/unit-tests).

## Lỗi xóa hoặc lưu

- Khi gặp lỗi quyền, đối chiếu UID của tài khoản đăng nhập với danh sách trong Render và Rules đã Publish. Quyền sửa, xóa cũng áp dụng cho phiếu cũ.
- **Mất mạng:** ứng dụng báo lỗi hữu hạn để không giữ nút ở trạng thái chờ mãi. Nếu mất kết nối sau khi đã gửi yêu cầu, Firebase vẫn có thể hoàn tất ghi/xóa khi mạng trở lại; tải lại danh sách trước khi thử lại.
- **Dữ liệu cũ thiếu thời gian hoặc loại phiếu:** giao diện giữ trạng thái không xác định; không tự gán ngày hiện tại. Loại cũ `COURSE` được hiểu là sa hình (`EXAM`).

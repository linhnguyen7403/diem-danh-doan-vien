const PASSWORD_ADMIN = "chi-doan-123";
// Thay URL Web App của bạn
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwcSbrrGtkIk6_yzE_L_44PYuLSOyveG0ra_KlkwgakxQQtYKXw0c2XJa8raD_60RA/exec";

const deviceId = localStorage.getItem("deviceId") || (
    localStorage.setItem("deviceId", navigator.userAgent),
    localStorage.getItem("deviceId")
);

let TIME_START, TIME_END;

// Chuyển HH:MM -> phút
function toMinutes(timeStr){ 
    const [h,m]=timeStr.split(":").map(Number); 
    return h*60+m; 
}

// Lấy giờ điểm danh từ server
async function loadTimeFromServer(){
    try{
        const res = await fetch(WEB_APP_URL+"?action=getTime");
        const data = await res.json();
        TIME_START = data.start;
        TIME_END = data.end;
    } catch(e){
        console.log("❌ Lỗi khi lấy thời gian từ server, dùng mặc định");
        TIME_START = "18:00";
        TIME_END = "19:30";
    }
}

// Điểm danh
async function diemDanh(){
    await loadTimeFromServer(); // lấy giờ mới nhất từ server

    const hoTen = document.getElementById("hoTen").value.trim();
    const truongTHPT = document.getElementById("truongTHPT").value.trim();
    const msg = document.getElementById("msg");

    if(!hoTen || !truongTHPT){ msg.innerText="❗ Vui lòng nhập đầy đủ thông tin"; return; }

    if(localStorage.getItem("daDiemDanh")==="1"){ 
        msg.innerText="⚠️ Thiết bị này đã điểm danh"; 
        return; 
    }

    const now = new Date();
    const gioHienTai = now.getHours()*60 + now.getMinutes();

    if(gioHienTai < toMinutes(TIME_START) || gioHienTai > toMinutes(TIME_END)){
        msg.innerText = `⛔ Ngoài thời gian điểm danh (${TIME_START} → ${TIME_END})`;
        return;
    }

    navigator.geolocation.getCurrentPosition(pos=>{
        const record = {
            hoTen,
            truongTHPT,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            deviceId
        };

        fetch(WEB_APP_URL,{
            method:"POST",
            body: JSON.stringify(record),
            headers: {"Content-Type":"application/json"}
        }).then(r=>r.json())
          .then(res=>{
            if(res.status==="ok"){ 
                msg.innerHTML=`✅ Điểm danh thành công<br>📍 (${record.lat.toFixed(6)},${record.lng.toFixed(6)})`;
                localStorage.setItem("daDiemDanh","1"); 
            } else msg.innerText="❌ Lỗi khi gửi dữ liệu";
          }).catch(e=>{ msg.innerText="❌ Lỗi kết nối"; });
    },()=>{ msg.innerText="❌ Vui lòng bật GPS để điểm danh"; });
}

// Admin login
async function loginAdmin(){
    const pw = prompt("Nhập mật khẩu quản lý:");
    if(pw === PASSWORD_ADMIN){
        document.getElementById("btnXuat").style.display = "block";
        document.getElementById("adminSettings").style.display = "block";

        await loadTimeFromServer();
        document.getElementById("timeStart").value = TIME_START;
        document.getElementById("timeEnd").value   = TIME_END;

        alert("✅ Đăng nhập quản lý thành công!");
    } else alert("❌ Mật khẩu không đúng!");
}

// Lưu giờ điểm danh (admin)
async function saveTimeSettings(){
    const timeStart = document.getElementById("timeStart").value;
    const timeEnd = document.getElementById("timeEnd").value;

    if(!timeStart || !timeEnd){ alert("❗ Vui lòng nhập đủ giờ"); return; }
    if(toMinutes(timeEnd) <= toMinutes(timeStart)){ alert("❌ Giờ kết thúc phải sau giờ bắt đầu"); return; }

    // Gửi lên server
    const res = await fetch(WEB_APP_URL,{
        method: "POST",
        body: JSON.stringify({action:"setTime", start:timeStart, end:timeEnd}),
        headers: {"Content-Type":"application/json"}
    });

    const data = await res.json();
    if(data.status === "ok"){
        TIME_START = timeStart;
        TIME_END = timeEnd;
        alert(`✅ Thời gian điểm danh đã lưu: ${TIME_START} → ${TIME_END}`);
    } else alert("❌ Lỗi khi lưu thời gian");
}

// Xuất CSV (admin)
async function xuatExcel(){
    try{
        const res = await fetch(WEB_APP_URL+"?action=getAllData");
        const data = await res.json();
        if(data.length === 0){ alert("Chưa có dữ liệu!"); return; }

        let csv = "Họ và tên,Trường THPT,Thời gian,Vĩ độ,Kinh độ,Thiết bị\n";
        data.forEach(d=>{
            csv += `"${d[0]}","${d[1]}","${d[2]}","${d[3]}","${d[4]}","${d[5]}"\n`;
        });

        const blob = new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8;"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `diem_danh_${new Date().toLocaleDateString()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    } catch(e){ alert("❌ Lỗi kết nối"); }
}

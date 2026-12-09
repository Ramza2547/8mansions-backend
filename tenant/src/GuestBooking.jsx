import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function GuestBooking() {
  const navigate = useNavigate();
  const [pdpaAccepted, setPdpaAccepted] = useState(false);
  const [showPdpaModal, setShowPdpaModal] = useState(false);

  return (
    <div className="flex flex-col min-h-screen bg-[#F0F0F0] font-sans relative">
      {/* Modal แสดงนโยบาย PDPA ฉบับเต็ม (TH / EN) */}
      {showPdpaModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-[120] p-4 backdrop-blur-sm">
          <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col text-left">
            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <h3 className="text-lg sm:text-xl font-extrabold text-[#2C3E50]">
                PDPA Privacy Notice / นโยบายคุ้มครองข้อมูลส่วนบุคคล
              </h3>
              <button
                type="button"
                onClick={() => setShowPdpaModal(false)}
                className="text-gray-400 hover:text-gray-700 font-bold text-xl px-2"
              >
                ×
              </button>
            </div>

            <div className="overflow-y-auto flex-1 pr-2 space-y-4 text-xs sm:text-sm text-gray-700 leading-relaxed">
              {/* English Version */}
              <div className="bg-blue-50/60 p-3.5 rounded-lg border border-blue-100">
                <h4 className="font-bold text-[#2C3E50] mb-1.5">English Notice (PDPA Compliance)</h4>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <b>Purpose of Collection:</b> Your personal information (Name, Passport/ID No., Gender, Nationality, Date of Birth, and Phone Number) is collected strictly for lease registration, tenant communication, and statutory foreign guest reporting (<b>TM30</b>) under Section 38 of Thailand&apos;s Immigration Act.
                  </li>
                  <li>
                    <b>Zero Image Storage:</b> Uploaded document images (if using OCR auto-fill) are processed temporarily in server memory (RAM) only and are <b>never saved or stored</b> on our server or database.
                  </li>
                  <li>
                    <b>Data Protection:</b> Stored text records are restricted to authorized 8 Mansions administrators with data masking (auto-hide) and audit logging enabled.
                  </li>
                </ul>
              </div>

              {/* Thai Version */}
              <div className="bg-gray-50 p-3.5 rounded-lg border border-gray-200">
                <h4 className="font-bold text-[#2C3E50] mb-1.5">ประกาศความเป็นส่วนตัว (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล PDPA)</h4>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <b>วัตถุประสงค์ในการเก็บข้อมูล:</b> ข้อมูลส่วนบุคคลของท่าน (ชื่อ-นามสกุล, เลขหนังสือเดินทาง/บัตรประชาชน, เพศ, สัญชาติ, วันเกิด และเบอร์โทรศัพท์) จะถูกใช้เพื่อการลงทะเบียนสัญญาเช่า การติดต่อประสานงาน และการแจ้งที่พักอาศัยของคนต่างด้าว (<b>ตม.30</b>) ตามมาตรา 38 แห่ง พ.ร.บ. คนเข้าเมือง เท่านั้น
                  </li>
                  <li>
                    <b>ไม่จัดเก็บรูปถ่ายเอกสาร:</b> หากท่านเลือกอัปโหลดภาพถ่ายพาสปอร์ตหรือบัตรประชาชน ระบบจะประมวลผลด้วย OCR ในหน่วยความจำชั่วคราวเท่านั้น และ<b>ไม่มีการบันทึกไฟล์ภาพ</b>ไว้บนเซิร์ฟเวอร์หรือฐานข้อมูล
                  </li>
                  <li>
                    <b>การรักษาความปลอดภัย:</b> ข้อมูลข้อความที่บันทึกจะเข้าถึงได้เฉพาะผู้ดูแลระบบของ 8 Mansions ที่ได้รับอนุญาต พร้อมระบบปิดบังเลขเอกสารอัตโนมัติ (Data Masking) และบันทึกประวัติการแก้ไขข้อมูล
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mt-5 pt-3 border-t">
              <button
                type="button"
                onClick={() => setShowPdpaModal(false)}
                className="flex-1 py-2.5 px-4 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-lg text-sm"
              >
                Close (ปิด)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPdpaAccepted(true);
                  setShowPdpaModal(false);
                }}
                className="flex-1 py-2.5 px-4 bg-[#2C3E50] hover:bg-black text-white font-bold rounded-lg text-sm"
              >
                Accept &amp; Close (ยอมรับและปิด)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navbar */}
      <nav className="sticky top-0 z-50 w-full bg-[#8FAFC1] shadow-md">
        <div className="flex justify-between items-stretch w-full min-h-[60px] sm:min-h-[80px]">
          <div className="flex gap-4 sm:gap-10 items-center px-[5%]">
            <span onClick={() => navigate('/')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium text-black hover:underline underline-offset-4 decoration-2">Home</span>
            <span onClick={() => navigate('/booking')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium text-black underline underline-offset-4 decoration-2">Booking</span>
            <span onClick={() => navigate('/comment')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium text-black hover:underline underline-offset-4 decoration-2">Comment</span>
          </div>
          <div className="bg-black px-4 sm:px-[30px] flex items-center justify-center">
            <img src="/logo.png" alt="8 Mansions Logo" className="h-[40px] sm:h-[70px] w-auto block object-contain" />
          </div>
        </div>
      </nav>

      {/* Frame 9 Content */}
      <div className="flex-1 flex justify-center items-center p-4">
        <div className="bg-white p-6 sm:p-10 rounded-lg shadow-xl w-full max-w-lg text-center animate-fade-in-up my-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1A1A1A] mb-3">Registration Method</h2>
          <p className="text-gray-600 mb-6 text-sm sm:text-base">Please accept the privacy notice and choose how you want to provide your information.</p>

          {/* กล่อง PDPA Consent (ภาษาไทย + อังกฤษ) */}
          <div className="text-left bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 sm:p-4 mb-6">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="pdpaConsent"
                checked={pdpaAccepted}
                onChange={(e) => setPdpaAccepted(e.target.checked)}
                className="w-5 h-5 mt-0.5 shrink-0 cursor-pointer accent-[#2C3E50]"
              />
              <div className="text-xs sm:text-[13px] text-gray-700 leading-relaxed">
                <label htmlFor="pdpaConsent" className="cursor-pointer block">
                  <span className="font-bold text-[#2C3E50]">PDPA Consent:</span> I consent to 8 Mansions collecting and processing my personal data strictly for lease registration and statutory <b>TM30</b> reporting. Document images are <b>not stored</b> on the server.
                  <span className="block mt-1.5 text-gray-600">
                    <span className="font-bold text-[#2C3E50]">ความยินยอม PDPA:</span> ข้าพเจ้ายินยอมให้ 8 Mansions จัดเก็บและประมวลผลข้อมูลส่วนบุคคลเพื่อการลงทะเบียนสัญญาเช่าและแจ้งที่พัก <b>ตม.30</b> ตามกฎหมายเท่านั้น โดยระบบจะ<b>ไม่จัดเก็บไฟล์รูปภาพ</b>ไว้บนเซิร์ฟเวอร์
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPdpaModal(true)}
                  className="mt-2 text-blue-700 hover:text-blue-900 font-bold underline text-xs"
                >
                  Read Full Privacy Notice / อ่านนโยบาย PDPA ฉบับเต็ม
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <button
              onClick={() => navigate('/upload-document', { state: { type: 'Passport' } })}
              disabled={!pdpaAccepted}
              className={`font-bold text-base sm:text-lg py-4 rounded transition-colors ${
                pdpaAccepted
                  ? 'bg-gray-800 hover:bg-black text-white shadow-md cursor-pointer'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Upload Passport (Auto-fill)
            </button>
            <button
              onClick={() => navigate('/upload-document', { state: { type: 'ID Card' } })}
              disabled={!pdpaAccepted}
              className={`font-bold text-base sm:text-lg py-4 rounded transition-colors ${
                pdpaAccepted
                  ? 'bg-[#8FAFC1] hover:bg-[#7fa1b5] text-white shadow-md cursor-pointer'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Upload ID Card (Auto-fill)
            </button>
            
            <div className="flex items-center my-1">
              <div className="flex-grow border-t border-gray-300"></div>
              <span className="px-3 text-gray-400 text-sm">OR</span>
              <div className="flex-grow border-t border-gray-300"></div>
            </div>

            <button
              onClick={() => navigate('/guest-form')}
              disabled={!pdpaAccepted}
              className={`border-2 font-bold text-base sm:text-lg py-4 rounded transition-colors ${
                pdpaAccepted
                  ? 'bg-white border-gray-300 hover:bg-gray-50 text-gray-700 shadow-sm cursor-pointer'
                  : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              Fill Manually
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default GuestBooking;
import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

function DataPage() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  
  // State สำหรับ Auto-Retry Loading
  const [isLoading, setIsLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [countdown, setCountdown] = useState(60);
  const [statusMessage, setStatusMessage] = useState('กำลังเชื่อมต่อฐานข้อมูล...');
  const retryCount = useRef(0);
  
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editingRoom, setEditingRoom] = useState('');
  
  const [viewingHistory, setViewingHistory] = useState(null);
  const [historyRoom, setHistoryRoom] = useState('');
  const [roomHistoryLogs, setRoomHistoryLogs] = useState([]);

  // State สำหรับ PDPA Data Masking (เก็บเวลานับถอยหลัง Auto-Hide 10 วินาที) และสถานะ Copy
  const [revealedDocs, setRevealedDocs] = useState({});
  const [copiedKey, setCopiedKey] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [alertMessage, setAlertMessage] = useState({ show: false, type: '', text: '' });

  const roomNames = ['A1', 'B1', 'C1', 'D1', 'A2', 'B2', 'C2', 'D2'];

  useEffect(() => {
    fetchCustomers();
    
    return () => {
      if (window.dataInterval) clearInterval(window.dataInterval);
      if (window.dataCountdown) clearInterval(window.dataCountdown);
    };
  }, []);

  // นับถอยหลังและซ่อนเลขเอกสารอัตโนมัติเมื่อครบ 10 วินาที (PDPA Auto-Hide)
  const hasRevealedDocs = Object.keys(revealedDocs).length > 0;

  useEffect(() => {
    if (!hasRevealedDocs) return;

    const timer = setInterval(() => {
      setRevealedDocs((prev) => {
        const next = {};
        for (const [key, sec] of Object.entries(prev)) {
          if (sec > 1) {
            next[key] = sec - 1;
          }
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [hasRevealedDocs]);

  const fetchCustomers = async () => {
    setIsLoading(true);
    setLoadProgress(0);
    setCountdown(60);
    setStatusMessage(retryCount.current > 0 ? `กำลังลองเชื่อมต่อใหม่รอบที่ ${retryCount.current}...` : 'กำลังเชื่อมต่อฐานข้อมูล...');

    window.dataInterval = setInterval(() => {
      setLoadProgress((prev) => (prev < 90 ? prev + Math.floor(Math.random() * 5) + 2 : prev));
    }, 1000);

    window.dataCountdown = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    try {
      const response = await axios.get('https://eightmansions-backend-1.onrender.com/api/customers/', { timeout: 60000 });
      
      clearInterval(window.dataInterval);
      clearInterval(window.dataCountdown);
      setLoadProgress(100);
      setStatusMessage('โหลดข้อมูลสำเร็จ!');
      
      if (Array.isArray(response.data)) {
        setCustomers(response.data);
      } else {
        setCustomers([]);
      }
      
      setTimeout(() => setIsLoading(false), 800);
      retryCount.current = 0; 
      
    } catch (error) {
      clearInterval(window.dataInterval);
      clearInterval(window.dataCountdown);
      
      setStatusMessage('เซิร์ฟเวอร์ยังไม่ตอบสนอง... กำลังเริ่มโหลดใหม่');
      retryCount.current += 1;
      
      setTimeout(() => fetchCustomers(), 3000);
    }
  };

  // ฟังก์ชันซ่อนเลขเอกสารบางหลักตามหลัก PDPA (เช่น AA1234567 -> AA*****67)
  const maskDocumentNo = (docNo) => {
    if (!docNo || docNo === '-') return '-';
    const str = String(docNo).trim();
    if (str.length <= 4) return '*'.repeat(str.length);
    return `${str.slice(0, 2)}${'*'.repeat(str.length - 4)}${str.slice(-2)}`;
  };

  const toggleRevealDoc = (key) => {
    setRevealedDocs((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key]; // กดปิดเองได้ทันทีก่อนครบ 10 วิ
      } else {
        next[key] = 10;   // เปิดดูชั่วคราว 10 วินาทีแล้วซ่อนอัตโนมัติ
      }
      return next;
    });
  };

  const handleCopyDoc = (docNo, key) => {
    if (!docNo || docNo === '-') return;
    navigator.clipboard.writeText(docNo);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const parseSafeDate = (dateStr) => {
    if (!dateStr || dateStr === '-') return null;
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const handleDeleteClick = (id, room) => {
    if (!id) return;
    navigate('/admin/delete-confirm', { state: { id: id, room: room } });
  };

  const handleEditClick = (customer, room) => {
    if (!customer) return;
    setEditingCustomer({ ...customer }); 
    setEditingRoom(room); 
  };

  const handleEditChange = (e) => {
    setEditingCustomer({
      ...editingCustomer,
      [e.target.name]: e.target.value
    });
  };

  const handleDateChange = (name, date) => {
    let value = '';
    if (date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      value = `${year}-${month}-${day}`;
    }
    setEditingCustomer({
      ...editingCustomer,
      [name]: value
    });
  };

  const toApiDate = (dateStr) => {
    if (!dateStr || dateStr === '-') return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

    let dateObj;
    if (dateStr.includes('/') && dateStr.split('/').length === 3) {
      const parts = dateStr.split('/');
      dateObj = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    } else {
      dateObj = new Date(dateStr);
    }

    if (isNaN(dateObj.getTime())) return null;

    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const trackChanges = (original, edited) => {
    const changes = [];
    const norm = (val) => (val === null || val === undefined ? '' : String(val).trim());

    // Tenant 1
    if (norm(original.name) !== norm(edited.name)) changes.push({ field: 'T1 Name', before: original.name || '-', after: edited.name || '-' });
    if (norm(original.document_no) !== norm(edited.document_no)) changes.push({ field: 'T1 Document No.', before: original.document_no || '-', after: edited.document_no || '-' });
    if (norm(original.gender) !== norm(edited.gender)) changes.push({ field: 'T1 Gender', before: original.gender || '-', after: edited.gender || '-' });
    if (norm(original.nationality) !== norm(edited.nationality)) changes.push({ field: 'T1 Nationality', before: original.nationality || '-', after: edited.nationality || '-' });
    if (toApiDate(original.date_of_birth) !== toApiDate(edited.date_of_birth)) changes.push({ field: 'T1 DOB', before: formatDate(original.date_of_birth), after: formatDate(edited.date_of_birth) });
    if (norm(original.phone) !== norm(edited.phone)) changes.push({ field: 'T1 Phone', before: original.phone || '-', after: edited.phone || '-' });
    
    // Tenant 2
    if (norm(original.name_2) !== norm(edited.name_2)) changes.push({ field: 'T2 Name', before: original.name_2 || '-', after: edited.name_2 || '-' });
    if (norm(original.document_no_2) !== norm(edited.document_no_2)) changes.push({ field: 'T2 Document No.', before: original.document_no_2 || '-', after: edited.document_no_2 || '-' });
    if (norm(original.gender_2) !== norm(edited.gender_2)) changes.push({ field: 'T2 Gender', before: original.gender_2 || '-', after: edited.gender_2 || '-' });
    if (norm(original.nationality_2) !== norm(edited.nationality_2)) changes.push({ field: 'T2 Nationality', before: original.nationality_2 || '-', after: edited.nationality_2 || '-' });
    if (toApiDate(original.date_of_birth_2) !== toApiDate(edited.date_of_birth_2)) changes.push({ field: 'T2 DOB', before: formatDate(original.date_of_birth_2), after: formatDate(edited.date_of_birth_2) });
    if (norm(original.phone_2) !== norm(edited.phone_2)) changes.push({ field: 'T2 Phone', before: original.phone_2 || '-', after: edited.phone_2 || '-' });

    // Lease
    if (toApiDate(original.lease_start) !== toApiDate(edited.lease_start)) changes.push({ field: 'Lease Start', before: formatDate(original.lease_start), after: formatDate(edited.lease_start) });
    if (toApiDate(original.lease_end) !== toApiDate(edited.lease_end)) changes.push({ field: 'Lease End', before: formatDate(original.lease_end), after: formatDate(edited.lease_end) });

    return changes;
  };

  const handleSaveEdit = async () => {
    try {
      const originalCustomer = customers.find(c => c.id === editingCustomer.id);

      const payload = {
        ...editingCustomer,
        date_of_birth: toApiDate(editingCustomer.date_of_birth),
        date_of_birth_2: toApiDate(editingCustomer.date_of_birth_2),
        lease_start: toApiDate(editingCustomer.lease_start),
        lease_end: toApiDate(editingCustomer.lease_end),
      };

      await axios.put(`https://eightmansions-backend-1.onrender.com/api/customers/${editingCustomer.id}/update/`, payload);
      
      const detectedChanges = trackChanges(originalCustomer, payload);
      if (detectedChanges.length > 0) {
        try {
          await axios.post('https://eightmansions-backend-1.onrender.com/api/history/', {
            customer: editingCustomer.id,
            changes: detectedChanges
          });
        } catch (logError) {
          console.error('ไม่สามารถบันทึกประวัติลงฐานข้อมูลได้:', logError);
        }
      }

      setEditingCustomer(null); 
      setEditingRoom(''); 
      fetchCustomers(); 

      setAlertMessage({ show: true, type: 'success', text: 'บันทึกการแก้ไขข้อมูลสำเร็จ!' });
      
    } catch (error) {
      console.error('Update error:', error.response);
      setAlertMessage({ 
        show: true, 
        type: 'error', 
        text: 'เกิดข้อผิดพลาด: ' + JSON.stringify(error.response?.data || error.message) 
      });
    }
  };

  const handleHistoryClick = async (customer, room) => {
    setViewingHistory(customer);
    setHistoryRoom(room);
    
    try {
      const response = await axios.get(`https://eightmansions-backend-1.onrender.com/api/history/?customer=${customer.id}`);
      setRoomHistoryLogs(response.data);
    } catch (error) {
      console.error("ดึงประวัติไม่สำเร็จ", error);
      setRoomHistoryLogs([]);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString || dateString === '-') return '-';
    
    let dateObj;
    if (dateString.includes('-') && dateString.split('-').length === 3) {
      dateObj = new Date(dateString);
    } else if (dateString.includes('/') && dateString.split('/').length === 3) {
      const parts = dateString.split('/');
      dateObj = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`); 
    } else {
      return dateString;
    }

    if (isNaN(dateObj.getTime())) return dateString;

    return dateObj.toLocaleDateString('en-GB', {
      day: '2-digit', 
      month: 'long', 
      year: 'numeric'
    });
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return '-';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute:'2-digit' });
  };

  const allRoomsData = roomNames.map((room) => {
    const cust = customers.find(c => {
      if (!c) return false;
      const dbRoom = String(c?.room || c?.room_number || "").toUpperCase().trim();
      return dbRoom === room.toUpperCase();
    });

    return {
      room: room,
      cust: cust,
      displayName: cust?.name || '-',
      displayDocNo: cust?.document_no || '-',
      displayGender: cust?.gender || '-',
      displayNationality: cust?.nationality || '-',
      displayDob: formatDate(cust?.date_of_birth),
      displayPhone: cust?.phone || '-',

      displayName2: cust?.name_2 || '',
      displayDocNo2: cust?.document_no_2 || '-',
      displayGender2: cust?.gender_2 || '-',
      displayNationality2: cust?.nationality_2 || '-',
      displayDob2: formatDate(cust?.date_of_birth_2),
      displayPhone2: cust?.phone_2 || '-',
      
      displayLeaseStart: formatDate(cust?.lease_start),
      displayLeaseEnd: formatDate(cust?.lease_end),
      isEmptyRoom: !cust,
      hasTenant2: !!(cust?.name_2) 
    };
  });

  const filteredRooms = allRoomsData.filter(item => {
    const search = searchTerm.toLowerCase().trim();
    if (!search) return true;
    return (
      item.room.toLowerCase().includes(search) || 
      item.displayName.toLowerCase().includes(search) || 
      item.displayNationality.toLowerCase().includes(search) ||
      item.displayDocNo.toLowerCase().includes(search) ||
      item.displayPhone.toLowerCase().includes(search) ||
      item.displayName2.toLowerCase().includes(search) || 
      item.displayNationality2.toLowerCase().includes(search) ||
      item.displayDocNo2.toLowerCase().includes(search) ||
      item.displayPhone2.toLowerCase().includes(search)
    );
  }).filter(item => {
    if (filterMode === 'occupied') return !item.isEmptyRoom;
    if (filterMode === 'vacant') return item.isEmptyRoom;
    if (filterMode === 'ending_soon') return !item.isEmptyRoom; 
    return true; 
  }).sort((a, b) => {
    if (filterMode === 'ending_soon') {
      const dateA = new Date(a.cust?.lease_end || '9999-12-31');
      const dateB = new Date(b.cust?.lease_end || '9999-12-31');
      return dateA - dateB; 
    }
    return 0; 
  });

  // UI ย่อยสำหรับแสดงเลขเอกสารแบบ PDPA Masking + Auto-Hide 10 วินาที + ปุ่ม Copy
  const renderDocumentNoField = (docNo, docKey) => {
    if (!docNo || docNo === '-') return <span>-</span>;
    const remainingSec = revealedDocs[docKey] || 0;
    const isRevealed = remainingSec > 0;

    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="font-mono text-[13px] tracking-wide">
          {isRevealed ? docNo : maskDocumentNo(docNo)}
        </span>
        <button
          type="button"
          onClick={() => toggleRevealDoc(docKey)}
          title={isRevealed ? 'Hide Document No.' : 'Show Document No. (10s)'}
          className="text-gray-500 hover:text-[#2C3E50] p-0.5 rounded transition-colors flex items-center gap-1"
        >
          {isRevealed ? (
            <>
              <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              </svg>
              <span className="text-[10px] font-mono font-bold text-red-500 bg-red-50 px-1 rounded">
                {remainingSec}s
              </span>
            </>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={() => handleCopyDoc(docNo, docKey)}
          title="Copy for TM30"
          className="text-gray-400 hover:text-blue-600 p-0.5 rounded transition-colors"
        >
          {copiedKey === docKey ? (
            <span className="text-[10px] font-bold text-green-600">Copied!</span>
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#EAEAEA] relative font-sans">
      <nav className="sticky top-0 z-50 w-full bg-[#8FAFC1] shadow-md">
        <div className="flex items-center justify-between min-h-[60px] flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-3 sm:gap-6 pl-3 sm:pl-8 py-2 font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] overflow-x-auto whitespace-nowrap">
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/admin')}>Home</span>
            <span className="cursor-pointer px-1 sm:px-2 underline">Data</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-gray-700 transition-colors" onClick={() => navigate('/admin/payment')}>Payment</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-gray-700 transition-colors" onClick={() => navigate('/admin/feedback')}>Feedback</span>
          </div>
          <div className="flex items-center ml-auto">
            <span onClick={() => navigate('/')} className="mr-3 sm:mr-8 cursor-pointer font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] whitespace-nowrap hover:text-red-700 transition-colors">Logout</span>
            <div className="bg-black min-h-[60px] px-3 sm:px-6 flex items-center justify-center">
              <img src="/logo.png" alt="8 Mansions Logo" className="h-[25px] sm:h-[40px]" />
            </div>
          </div>
        </div>
      </nav>

      <div className="flex justify-center flex-1 py-8 sm:py-12 px-4 sm:px-10">
        <div className="w-full max-w-5xl">
          
          <div className="flex flex-col sm:flex-row justify-center gap-4 mb-8">
            <button 
              onClick={() => navigate('/admin/financial-data')} 
              className="bg-[#2C3E50] hover:bg-black text-white font-extrabold py-3 px-10 rounded-full shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 active:scale-95"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
              Financial Data
            </button>

            <a 
              href="https://tm30.immigration.go.th/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="bg-[#607D8B] hover:bg-[#455A64] text-white font-extrabold py-3 px-10 rounded-full shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 active:scale-95"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
              TM30 Registration
            </a>
          </div>

          <div className="mb-6 flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-lg shadow-sm gap-4">
            <h2 className="text-xl font-bold text-[#2C3E50] whitespace-nowrap">Rooms Data <span className="text-sm font-normal text-gray-500">({filteredRooms.length} found)</span></h2>
            
            <div className="flex flex-col sm:flex-row w-full md:w-auto gap-3">
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                className="w-full sm:w-auto p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#8FAFC1] outline-none cursor-pointer bg-gray-50 text-gray-700 font-medium"
              >
                <option value="all">All Rooms (ทั้งหมด)</option>
                <option value="occupied">Occupied (มีผู้เช่า)</option>
                <option value="vacant">Vacant (ห้องว่าง)</option>
                <option value="ending_soon">Ending Soon (ใกล้หมดสัญญา)</option>
              </select>

              <div className="relative w-full sm:w-80">
                <input
                  type="text"
                  placeholder="Search room, name, nationality, phone, ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full p-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#8FAFC1] outline-none transition-shadow"
                />
                <svg className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-8 items-start relative min-h-[400px]">
            {isLoading ? (
              <div className="absolute inset-0 bg-[#EAEAEA]/95 backdrop-blur-sm z-10 flex flex-col items-center justify-center py-10 rounded-lg shadow-sm border border-gray-200">
                <div className="w-16 h-16 border-4 border-[#8FAFC1] border-t-[#2C3E50] rounded-full animate-spin mb-4 shadow-lg"></div>
                <h3 className="text-xl font-extrabold text-[#2C3E50] mb-2">{statusMessage}</h3>
                
                <div className="w-64 bg-gray-300 rounded-full h-2.5 my-3">
                  <div 
                    className="bg-[#2C3E50] h-2.5 rounded-full transition-all duration-500 ease-out" 
                    style={{ width: `${loadProgress}%` }}
                  ></div>
                </div>
                
                <p className="text-[#1A1A1A] font-bold text-sm font-mono mt-1">
                  ใช้เวลาประมาณ: <span className="text-red-600">{countdown}</span> วินาที
                </p>
                <p className="text-gray-500 font-medium text-center px-4 text-[11px] mt-4">
                  (ระบบจะพยายามดึงข้อมูลใหม่อัตโนมัติ โดยไม่ต้องรีเฟรชหน้าเว็บ)
                </p>
              </div>
            ) : filteredRooms.length > 0 ? (
              filteredRooms.map((data, index) => (
                <div key={index} className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-5 sm:p-6 rounded-lg shadow-md hover:shadow-xl transition-shadow duration-300 border-l-4 border-transparent hover:border-[#8FAFC1]">
                  
                  <div className="text-[13px] sm:text-[14px] text-[#1A1A1A] leading-relaxed mb-4 sm:mb-0 w-full pr-4">
                    <div className="font-extrabold text-[16px] sm:text-[18px] mb-3 text-[#2C3E50] border-b pb-1">Room {data.room}</div>
                    
                    {/* Tenant 1 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                      <div><span className="font-semibold text-gray-600">Name (T1):</span> <br/>{data.displayName}</div>
                      <div><span className="font-semibold text-gray-600">Nationality (T1):</span> <br/>{data.displayNationality}</div>
                      <div><span className="font-semibold text-gray-600">Gender:</span> <br/>{data.displayGender}</div>
                      <div><span className="font-semibold text-gray-600">Date of Birth:</span> <br/>{data.displayDob}</div>
                      <div>
                        <span className="font-semibold text-gray-600">Passport / ID No.:</span> <br/>
                        {renderDocumentNoField(data.displayDocNo, `${data.room}-t1`)}
                      </div>
                      <div><span className="font-semibold text-gray-600">Phone:</span> <br/>{data.displayPhone}</div>
                    </div>

                    {/* Tenant 2 */}
                    {data.hasTenant2 && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                          <div><span className="font-semibold text-green-700">Name (T2):</span> <br/>{data.displayName2}</div>
                          <div><span className="font-semibold text-green-700">Nationality (T2):</span> <br/>{data.displayNationality2}</div>
                          <div><span className="font-semibold text-green-700">Gender (T2):</span> <br/>{data.displayGender2}</div>
                          <div><span className="font-semibold text-green-700">Date of Birth (T2):</span> <br/>{data.displayDob2 !== '-' ? data.displayDob2 : '-'}</div>
                          <div>
                            <span className="font-semibold text-green-700">Passport / ID No. (T2):</span> <br/>
                            {renderDocumentNoField(data.displayDocNo2, `${data.room}-t2`)}
                          </div>
                          <div><span className="font-semibold text-green-700">Phone (T2):</span> <br/>{data.displayPhone2}</div>
                        </div>
                      </div>
                    )}
                    
                    {/* Lease Dates */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-1">
                      <div className="col-span-1 sm:col-span-2 mt-3 pt-3 border-t border-dashed">
                        <span className="font-semibold text-blue-700">Lease Start:</span> {data.displayLeaseStart}
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className={`font-semibold ${filterMode === 'ending_soon' ? 'text-red-600 font-extrabold bg-red-100 px-1 rounded' : 'text-red-600'}`}>
                          Lease End:
                        </span> {data.displayLeaseEnd}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                    <button 
                      onClick={() => handleEditClick(data.cust, data.room)}
                      disabled={data.isEmptyRoom}
                      className={`w-full sm:w-auto text-white font-bold py-2 sm:py-3 px-5 rounded transition-all duration-200 text-[14px] sm:text-[15px] shadow-sm
                        ${data.isEmptyRoom ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' : 'bg-[#F39C12] hover:bg-[#D68910] active:scale-95'}`}
                    >
                      Edit
                    </button>

                    <button 
                      onClick={() => handleHistoryClick(data.cust, data.room)}
                      disabled={data.isEmptyRoom}
                      className={`w-full sm:w-auto text-white font-bold py-2 sm:py-3 px-5 rounded transition-all duration-200 text-[14px] sm:text-[15px] shadow-sm
                        ${data.isEmptyRoom ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' : 'bg-[#3498DB] hover:bg-[#2980B9] active:scale-95'}`}
                    >
                      History
                    </button>

                    <button 
                      onClick={() => handleDeleteClick(data.cust?.id, data.room)}
                      disabled={data.isEmptyRoom}
                      className={`w-full sm:w-auto text-white font-bold py-2 sm:py-3 px-5 rounded transition-all duration-200 text-[14px] sm:text-[15px] shadow-sm whitespace-nowrap
                        ${data.isEmptyRoom ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' : 'bg-[#FF0000] hover:bg-red-700 active:scale-95'}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-1 md:col-span-2 text-center py-10 bg-white rounded-lg shadow-sm border border-gray-200">
                <p className="text-gray-500 text-lg">No results found.</p>
                <button onClick={() => {setSearchTerm(''); setFilterMode('all');}} className="mt-4 text-[#3498DB] hover:underline font-bold">Clear Filters</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Popup Edit Customer */}
      {editingCustomer && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-[100] p-4">
          <div className="bg-white p-6 sm:p-8 rounded-lg shadow-2xl w-full max-w-lg animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-5 text-[#2C3E50] border-b pb-2">
              Edit Customer <span className="text-[#3498DB]">({editingRoom})</span>
            </h2>
            <div className="flex flex-col gap-4">
              
              {/* Tenant 1 */}
              <div className="bg-gray-50 p-4 rounded-lg border">
                <h3 className="font-bold text-[#2C3E50] mb-3">Tenant 1</h3>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-sm">Name</label>
                    <input type="text" name="name" value={editingCustomer.name || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none" />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-sm">Passport / ID Card No.</label>
                    <input type="text" name="document_no" value={editingCustomer.document_no || ''} onChange={handleEditChange} placeholder="e.g. AA1234567 or 1100100123456" className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Gender</label>
                      <select name="gender" value={editingCustomer.gender || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none bg-white cursor-pointer">
                        <option value="">-- Select Gender --</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Nationality</label>
                      <input type="text" name="nationality" value={editingCustomer.nationality || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Date of Birth</label>
                      <DatePicker
                        selected={parseSafeDate(editingCustomer.date_of_birth)}
                        onChange={(date) => handleDateChange('date_of_birth', date)}
                        dateFormat="dd MMMM yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        yearDropdownItemNumber={100}
                        scrollableYearDropdown
                        maxDate={new Date()}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none bg-white cursor-pointer"
                        wrapperClassName="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Phone Number</label>
                      <input type="tel" name="phone" value={editingCustomer.phone || ''} onChange={handleEditChange} placeholder="e.g. +66 90 555 5555" className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tenant 2 */}
              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <h3 className="font-bold text-green-800 mb-3">Tenant 2 (Optional)</h3>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-sm">Name</label>
                    <input type="text" name="name_2" value={editingCustomer.name_2 || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none" />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-sm">Passport / ID Card No.</label>
                    <input type="text" name="document_no_2" value={editingCustomer.document_no_2 || ''} onChange={handleEditChange} placeholder="e.g. AA1234567 or 1100100123456" className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Gender</label>
                      <select name="gender_2" value={editingCustomer.gender_2 || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none bg-white cursor-pointer">
                        <option value="">-- Select Gender --</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Nationality</label>
                      <input type="text" name="nationality_2" value={editingCustomer.nationality_2 || ''} onChange={handleEditChange} className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Date of Birth</label>
                      <DatePicker
                        selected={parseSafeDate(editingCustomer.date_of_birth_2)}
                        onChange={(date) => handleDateChange('date_of_birth_2', date)}
                        dateFormat="dd MMMM yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        yearDropdownItemNumber={100}
                        scrollableYearDropdown
                        maxDate={new Date()}
                        className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none bg-white cursor-pointer"
                        wrapperClassName="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-sm">Phone Number</label>
                      <input type="tel" name="phone_2" value={editingCustomer.phone_2 || ''} onChange={handleEditChange} placeholder="e.g. +66 90 555 5555" className="w-full p-2 border rounded focus:ring-2 focus:ring-green-400 outline-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Lease Dates */}
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-sm text-blue-700">Lease Start</label>
                  <DatePicker
                    selected={parseSafeDate(editingCustomer.lease_start)}
                    onChange={(date) => handleDateChange('lease_start', date)}
                    dateFormat="dd MMMM yyyy"
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none bg-white cursor-pointer"
                    wrapperClassName="w-full"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-sm text-red-600">Lease End</label>
                  <DatePicker
                    selected={parseSafeDate(editingCustomer.lease_end)}
                    onChange={(date) => handleDateChange('lease_end', date)}
                    dateFormat="dd MMMM yyyy"
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-[#8FAFC1] outline-none bg-white cursor-pointer"
                    wrapperClassName="w-full"
                  />
                </div>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => { setEditingCustomer(null); setEditingRoom(''); }} className="px-5 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold rounded transition-colors">Cancel</button>
              <button onClick={handleSaveEdit} className="px-5 py-2 bg-[#27AE60] hover:bg-[#1E8449] text-white font-bold rounded transition-colors shadow-md">Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* Popup Audit Log */}
      {viewingHistory && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-[100] p-4">
          <div className="bg-white p-6 sm:p-8 rounded-lg shadow-2xl w-full max-w-3xl animate-fade-in-up max-h-[90vh] flex flex-col">
            <h2 className="text-2xl font-bold mb-5 text-[#2C3E50] border-b pb-2 shrink-0">
              Audit Log <span className="text-[#3498DB]">({historyRoom})</span>
            </h2>
            
            <div className="overflow-y-auto flex-1 pr-2">
              {roomHistoryLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-gray-500">
                  <svg className="w-16 h-16 mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                  <p className="text-lg font-semibold">ผู้เช่ารายนี้ยังไม่มีการแก้ไขข้อมูล</p>
                </div>
              ) : (
                <table className="min-w-full bg-white border border-gray-200 text-left">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="py-3 px-4 border-b text-sm font-semibold text-gray-700">Date & Time</th>
                      <th className="py-3 px-4 border-b text-sm font-semibold text-gray-700">Field Changed</th>
                      <th className="py-3 px-4 border-b text-sm font-semibold text-red-500">Before</th>
                      <th className="py-3 px-4 border-b text-sm font-semibold text-green-600">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roomHistoryLogs.map((log, logIndex) => (
                      log.changes.map((change, changeIndex) => {
                        const isDateField = ['T1 DOB', 'T2 DOB', 'Lease Start', 'Lease End'].includes(change.field);
                        const isDocField = ['T1 Document No.', 'T2 Document No.'].includes(change.field);
                        const beforeVal = isDateField ? formatDate(change.before) : (isDocField ? maskDocumentNo(change.before) : change.before);
                        const afterVal = isDateField ? formatDate(change.after) : (isDocField ? maskDocumentNo(change.after) : change.after);

                        return (
                          <tr key={`${logIndex}-${changeIndex}`} className="hover:bg-gray-50 border-b last:border-0">
                            <td className="py-3 px-4 text-sm text-gray-600">{formatDateTime(log.timestamp)}</td>
                            <td className="py-3 px-4 text-sm text-gray-800 font-medium">{change.field}</td>
                            <td className="py-3 px-4 text-sm text-red-500 line-through">{beforeVal}</td>
                            <td className="py-3 px-4 text-sm text-green-600 font-bold">{afterVal}</td>
                          </tr>
                        );
                      })
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end gap-3 mt-6 shrink-0 pt-4 border-t">
              <button onClick={() => { setViewingHistory(null); setHistoryRoom(''); }} className="px-6 py-2 bg-gray-800 hover:bg-black text-white font-bold rounded transition-colors shadow-md">
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Alert Popup */}
      {alertMessage.show && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-[110] p-4 animate-fade-in backdrop-blur-sm">
          <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-2xl w-full max-w-sm flex flex-col items-center text-center transform transition-all scale-100">
            
            {alertMessage.type === 'success' && (
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4 text-green-500 shadow-sm border-4 border-green-50">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
              </div>
            )}
            {alertMessage.type === 'error' && (
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-500 shadow-sm border-4 border-red-50">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"></path></svg>
              </div>
            )}
            {alertMessage.type === 'warning' && (
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mb-4 text-yellow-500 shadow-sm border-4 border-yellow-50">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
              </div>
            )}
            
            <h3 className={`text-xl font-extrabold mb-2 
              ${alertMessage.type === 'success' ? 'text-green-700' : ''}
              ${alertMessage.type === 'error' ? 'text-red-700' : ''}
              ${alertMessage.type === 'warning' ? 'text-yellow-600' : ''}
            `}>
              {alertMessage.type === 'success' && 'Success!'}
              {alertMessage.type === 'error' && 'Error!'}
              {alertMessage.type === 'warning' && 'Please Wait'}
            </h3>
            
            <p className="text-gray-600 mb-6 font-medium leading-relaxed">{alertMessage.text}</p>
            
            <button
              onClick={() => setAlertMessage({ show: false, type: '', text: '' })}
              className={`px-8 py-3 font-bold text-white rounded-xl transition-transform active:scale-95 w-full shadow-md 
                ${alertMessage.type === 'success' ? 'bg-[#27AE60] hover:bg-[#1E8449]' : ''}
                ${alertMessage.type === 'error' ? 'bg-[#E74C3C] hover:bg-[#C0392B]' : ''}
                ${alertMessage.type === 'warning' ? 'bg-[#F39C12] hover:bg-[#D68910]' : ''}
              `}
            >
              OK
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default DataPage;
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function AdminFeedback() {
  const navigate = useNavigate();
  const [feedbacks, setFeedbacks] = useState([]);
  
  const [activeTab, setActiveTab] = useState('feedback'); // 'feedback' | 'repair'

  const [filterMonth, setFilterMonth] = useState(''); 
  const [filterStatus, setFilterStatus] = useState(''); 
  const [filterRoom, setFilterRoom] = useState(''); 
  
  const [cardStatuses, setCardStatuses] = useState({}); 

  const [isLoading, setIsLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [countdown, setCountdown] = useState(60);
  const [statusMessage, setStatusMessage] = useState('กำลังเชื่อมต่อฐานข้อมูลคอมเมนต์...');
  const retryCount = useRef(0);

  const roomNames = ['A1', 'B1', 'C1', 'D1', 'A2', 'B2', 'C2', 'D2'];

  const REPAIR_BADGE_STYLES = {
    'Major / Long-Term': {
      badge: 'bg-red-100 text-red-700 border border-red-300',
      border: 'border-red-500'
    },
    'Major / Quick Fix': {
      badge: 'bg-orange-100 text-orange-700 border border-orange-300',
      border: 'border-orange-500'
    },
    'Minor / Long-Term': {
      badge: 'bg-purple-100 text-purple-700 border border-purple-300',
      border: 'border-purple-500'
    },
    'Minor / Quick Fix': {
      badge: 'bg-amber-100 text-amber-800 border border-amber-300',
      border: 'border-amber-500'
    }
  };

  useEffect(() => { 
    fetchFeedbacks(); 

    return () => {
      if (window.feedbackInterval) clearInterval(window.feedbackInterval);
      if (window.feedbackCountdown) clearInterval(window.feedbackCountdown);
    };
  }, []);

  const fetchFeedbacks = async () => {
    setIsLoading(true);
    setLoadProgress(0);
    setCountdown(60);
    setStatusMessage(retryCount.current > 0 ? `กำลังลองเชื่อมต่อใหม่รอบที่ ${retryCount.current}...` : 'กำลังเตรียมข้อมูล Feedback...');

    window.feedbackInterval = setInterval(() => {
      setLoadProgress((prev) => (prev < 90 ? prev + Math.floor(Math.random() * 5) + 2 : prev));
    }, 1000);

    window.feedbackCountdown = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    try {
      const response = await axios.get('https://eightmansions-backend-1.onrender.com/api/feedbacks/', { timeout: 60000 });
      
      const sortedData = response.data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setFeedbacks(sortedData);

      setStatusMessage('กำลังวิเคราะห์ Sentiment และคัดกรองงานซ่อม...');

      const statuses = {};
      const promises = sortedData.map(async (fb) => {
        try {
           const res = await axios.post('https://eightmansions-backend-1.onrender.com/api/sentiment/', { text: fb.comment });
           
           const sLabel = (res.data.sentiment_label || 'Neutral').toUpperCase();
           let sColor = "bg-gray-100 text-gray-600";
           if (sLabel === "POSITIVE") sColor = "bg-green-100 text-green-700";
           else if (sLabel === "NEGATIVE") sColor = "bg-red-100 text-red-700";

           const isRepair = Boolean(res.data.is_repair);
           const rLevel = res.data.repair_level || 'None';

           statuses[fb.id] = { 
             sentiment: sLabel, 
             sentimentColor: sColor,
             isRepair,
             repairLevel: rLevel
           };
        } catch(e) {
           statuses[fb.id] = { 
             sentiment: "NEUTRAL", 
             sentimentColor: "bg-gray-100 text-gray-400",
             isRepair: false,
             repairLevel: "None"
           };
        }
      });
      await Promise.all(promises);
      setCardStatuses(statuses); 

      clearInterval(window.feedbackInterval);
      clearInterval(window.feedbackCountdown);
      setLoadProgress(100);
      setStatusMessage('โหลดข้อมูลสำเร็จ!');
      
      setTimeout(() => setIsLoading(false), 800);
      retryCount.current = 0;

    } catch (error) { 
      console.error("ดึงข้อมูลคอมเมนต์ไม่สำเร็จ", error); 
      
      clearInterval(window.feedbackInterval);
      clearInterval(window.feedbackCountdown);
      
      setStatusMessage('เซิร์ฟเวอร์ยังไม่ตอบสนอง... กำลังเริ่มดึงข้อมูลใหม่');
      retryCount.current += 1;
      
      setTimeout(() => fetchFeedbacks(), 3000);
    }
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleString('en-GB', { 
      day: '2-digit', 
      month: 'long', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const generateMonthOptions = () => {
    const options = [];
    let current = new Date(2026, 0); 
    const currentDate = new Date();
    while (current <= currentDate) {
      options.push({ value: `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`, label: `${current.toLocaleString('en-US', { month: 'short' })} ${current.getFullYear()}` });
      current.setMonth(current.getMonth() + 1);
    }
    return options.reverse(); 
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setFilterStatus('');
  };

  // นับจำนวนแยกขาดจากกัน
  const repairCount = feedbacks.filter(fb => cardStatuses[fb.id]?.isRepair).length;
  const sentimentCount = feedbacks.filter(fb => cardStatuses[fb.id] && !cardStatuses[fb.id].isRepair).length;

  const filteredFeedbacks = feedbacks.filter(fb => {
    const statusObj = cardStatuses[fb.id];
    if (!statusObj) return false;

    // แยกการ์ด Repair ออกจาก Sentiment ขาดจากกัน
    if (activeTab === 'feedback' && statusObj.isRepair) return false;
    if (activeTab === 'repair' && !statusObj.isRepair) return false;

    let monthMatch = true;
    if (filterMonth) {
      const fbDate = new Date(fb.created_at);
      monthMatch = `${fbDate.getFullYear()}-${String(fbDate.getMonth() + 1).padStart(2, '0')}` === filterMonth;
    }

    let statusMatch = true;
    if (filterStatus) {
      if (activeTab === 'feedback') {
        statusMatch = statusObj.sentiment === filterStatus;
      } else {
        statusMatch = statusObj.repairLevel === filterStatus;
      }
    }

    let roomMatch = true;
    if (filterRoom) {
      roomMatch = String(fb.room).toUpperCase().trim() === filterRoom;
    }

    return monthMatch && statusMatch && roomMatch;
  });

  return (
    <div className="flex flex-col min-h-screen bg-[#EAEAEA] font-sans relative">
      <nav className="sticky top-0 z-50 w-full bg-[#8FAFC1] shadow-md">
        <div className="flex items-center justify-between min-h-[60px] flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-3 sm:gap-6 pl-3 sm:pl-8 py-2 font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] overflow-x-auto whitespace-nowrap">
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/admin')}>Home</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/data')}>Data</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/admin/payment')}>Payment</span>
            <span className="cursor-pointer px-1 sm:px-2 underline text-gray-900">Feedback</span>
          </div>
          <div className="flex items-center ml-auto">
            <span onClick={() => navigate('/')} className="mr-3 sm:mr-8 cursor-pointer font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] whitespace-nowrap hover:text-red-700">Logout</span>
            <div className="bg-black min-h-[60px] px-3 sm:px-6 flex items-center justify-center">
              <img src="/logo.png" alt="Logo" className="h-[25px] sm:h-[40px]" />
            </div>
          </div>
        </div>
      </nav>

      <div className="flex-1 p-4 sm:p-8 md:p-12 max-w-7xl mx-auto w-full relative">
        
        {isLoading && (
          <div className="fixed inset-0 top-[60px] z-[100] flex flex-col items-center justify-center pb-[15vh] bg-[#EAEAEA]/95 backdrop-blur-sm">
            <div className="w-16 h-16 border-4 border-[#8FAFC1] border-t-[#2C3E50] rounded-full animate-spin mb-6 shadow-lg"></div>
            <h3 className="text-xl font-extrabold text-[#2C3E50] mb-3 text-center px-4">{statusMessage}</h3>
            
            <div className="w-64 bg-gray-300 rounded-full h-2.5 my-3 shadow-inner overflow-hidden">
              <div 
                className="bg-[#2C3E50] h-full rounded-full transition-all duration-500 ease-out" 
                style={{ width: `${loadProgress}%` }}
              ></div>
            </div>
            
            <p className="text-[#1A1A1A] font-bold text-sm font-mono mt-2">
              ใช้เวลาประมาณ: <span className="text-red-600">{countdown}</span> วินาที
            </p>
            <p className="text-gray-500 font-medium text-center px-4 text-[11px] mt-4">
              (ระบบจะพยายามดึงข้อมูลและวิเคราะห์ Sentiment ใหม่อัตโนมัติ โดยไม่ต้องรีเฟรชหน้าเว็บ)
            </p>
          </div>
        )}

        <div className={`transition-opacity duration-500 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
          
          {/* 🌟 แถบด้านบน: Tab ซ้าย + ปุ่ม View Overview Dashboard ขวา */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mb-6">
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => handleTabChange('feedback')}
                className={`px-6 py-3 rounded-xl font-extrabold text-sm sm:text-base transition-all shadow-sm flex items-center gap-2 ${
                  activeTab === 'feedback'
                    ? 'bg-[#2C3E50] text-white shadow-md scale-[1.02]'
                    : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-300'
                }`}
              >
                <span>Sentiment Feedback</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === 'feedback' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
                  {sentimentCount}
                </span>
              </button>

              <button
                onClick={() => handleTabChange('repair')}
                className={`px-6 py-3 rounded-xl font-extrabold text-sm sm:text-base transition-all shadow-sm flex items-center gap-2 ${
                  activeTab === 'repair'
                    ? 'bg-[#D35400] text-white shadow-md scale-[1.02]'
                    : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-300'
                }`}
              >
                <span>Repair Requests</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === 'repair' ? 'bg-white/20 text-white' : 'bg-orange-100 text-orange-700'}`}>
                  {repairCount}
                </span>
              </button>
            </div>

            <button 
              onClick={() => navigate('/admin/feedback/dashboard', { state: { initialTab: activeTab === 'repair' ? 'repair' : 'sentiment' } })}
              disabled={isLoading || feedbacks.length === 0}
              className={`py-3 px-6 rounded-xl font-bold text-sm sm:text-base transition-all shadow-md whitespace-nowrap ${(isLoading || feedbacks.length === 0) ? 'bg-gray-300 text-gray-500 cursor-not-allowed border border-gray-400' : 'bg-[#1A1A1A] hover:bg-gray-800 text-white active:scale-95'}`}
            >
              View Overview Dashboard
            </button>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 sm:mb-8 gap-4">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] whitespace-nowrap">
              {activeTab === 'feedback' ? 'Feedback Center (Sentiment)' : 'Maintenance & Repair Center'}
            </h1>
            
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 bg-white p-2 sm:p-3 rounded-lg shadow-sm border border-gray-300 w-full md:w-auto">
              
              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <label className="font-bold text-gray-700 text-sm sm:text-base hidden sm:block">Month:</label>
                <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} disabled={isLoading} className="p-2 border border-gray-300 rounded outline-none cursor-pointer bg-white text-gray-800 font-medium w-full sm:w-auto min-w-[130px] text-sm sm:text-base">
                  <option value="">-- All Months --</option>
                  {generateMonthOptions().map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <label className="font-bold text-gray-700 text-sm sm:text-base hidden sm:block ml-1">
                  {activeTab === 'feedback' ? 'Sentiment:' : 'Repair Type:'}
                </label>
                {activeTab === 'feedback' ? (
                  <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} disabled={isLoading} className="p-2 border border-gray-300 rounded outline-none cursor-pointer bg-white text-gray-800 font-medium w-full sm:w-auto min-w-[140px] text-sm sm:text-base">
                    <option value="">-- All Sentiments --</option>
                    <option value="POSITIVE">Positive</option>
                    <option value="NEGATIVE">Negative</option>
                    <option value="NEUTRAL">Neutral</option>
                  </select>
                ) : (
                  <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} disabled={isLoading} className="p-2 border border-gray-300 rounded outline-none cursor-pointer bg-white text-gray-800 font-medium w-full sm:w-auto min-w-[170px] text-sm sm:text-base">
                    <option value="">-- All Repair Types --</option>
                    <option value="Major / Long-Term">Major / Long-Term</option>
                    <option value="Major / Quick Fix">Major / Quick Fix</option>
                    <option value="Minor / Long-Term">Minor / Long-Term</option>
                    <option value="Minor / Quick Fix">Minor / Quick Fix</option>
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <label className="font-bold text-gray-700 text-sm sm:text-base hidden sm:block ml-1">Room:</label>
                <select value={filterRoom} onChange={(e) => setFilterRoom(e.target.value)} disabled={isLoading} className="p-2 border border-gray-300 rounded outline-none cursor-pointer bg-white text-gray-800 font-medium w-full sm:w-auto min-w-[110px] text-sm sm:text-base">
                  <option value="">-- All Rooms --</option>
                  {roomNames.map((room) => <option key={room} value={room}>Room {room}</option>)}
                </select>
              </div>

              {(filterMonth || filterStatus || filterRoom) && (
                <button onClick={() => { setFilterMonth(''); setFilterStatus(''); setFilterRoom(''); }} disabled={isLoading} className="text-sm text-red-500 font-bold px-2 py-1 hover:bg-red-50 rounded transition-colors">
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          <div className="mb-4 text-gray-600 font-medium text-sm sm:text-base">
            Showing {isLoading ? '0' : filteredFeedbacks.length} {activeTab === 'feedback' ? 'feedbacks' : 'repair requests'}
          </div>

          {!isLoading && filteredFeedbacks.length === 0 ? (
            <div className="text-center py-16 sm:py-20 bg-white rounded-xl shadow-sm border border-dashed border-gray-400 mx-2 sm:mx-0">
              <p className="text-gray-400 text-base sm:text-lg">
                {activeTab === 'feedback' ? 'No feedback available for this filter.' : 'No repair requests found for this filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 min-h-[300px]">
              {filteredFeedbacks.map((fb) => {
                const st = cardStatuses[fb.id];
                const repairStyle = REPAIR_BADGE_STYLES[st?.repairLevel] || {
                  badge: 'bg-gray-100 text-gray-600',
                  border: 'border-[#8FAFC1]'
                };
                const borderColor = activeTab === 'repair' ? repairStyle.border : 'border-[#8FAFC1]';

                return (
                  <div key={fb.id} className={`bg-white p-5 sm:p-6 rounded-xl shadow-md border-t-4 ${borderColor} flex flex-col justify-between`}>
                    <div>
                      <div className="flex justify-between items-center border-b pb-2 sm:pb-3 mb-3 sm:mb-4">
                        <h3 className="text-lg sm:text-xl font-bold text-gray-800">Room {fb.room}</h3>
                        <span className="text-[9px] sm:text-[10px] text-gray-400 font-medium">{formatDateTime(fb.created_at)}</span>
                      </div>
                      <p className="text-gray-700 text-sm sm:text-base leading-relaxed italic">"{fb.comment}"</p>
                    </div>

                    <div className="mt-4 sm:mt-6 pt-2 sm:pt-3 border-t border-gray-100 flex flex-wrap gap-2 items-center">
                      {activeTab === 'feedback' ? (
                        <span className={`text-[9px] sm:text-[10px] px-2 py-1 rounded font-extrabold tracking-wider ${st?.sentimentColor || 'bg-gray-100 text-gray-400'}`}>
                          SENTIMENT: {st ? st.sentiment : 'ANALYZING...'}
                        </span>
                      ) : (
                        <span className={`text-[9px] sm:text-[10px] px-2 py-1 rounded font-extrabold tracking-wider uppercase ${repairStyle.badge}`}>
                          REPAIR: {st?.repairLevel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminFeedback;
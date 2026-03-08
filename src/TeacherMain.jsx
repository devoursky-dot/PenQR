import React, { useState, useEffect } from 'react';
import { auth, googleProvider, db } from './firebase_conf';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, collection, onSnapshot, query, orderBy, deleteDoc, getDocs } from 'firebase/firestore';
import { QRCodeCanvas } from 'qrcode.react';
import { MessageSquare } from 'lucide-react';
import { generateRoomId, downloadCSV } from './utils';
import CanvasBoard from './CanvasBoard';

const TeacherMain = () => {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('dashboard'); // 'dashboard', 'canvas', 'session'
  const [currentRoom, setCurrentRoom] = useState(null);
  const [responses, setResponses] = useState([]);
  const [groupInfo, setGroupInfo] = useState({ id: '', pw: '' });
  const [boardImage, setBoardImage] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, currentUser => setUser(currentUser));
    return () => unsubscribe();
  }, []);

  // 답변 실시간 수신 리스너
  useEffect(() => {
    if (view === 'session' && currentRoom) {
      const q = query(collection(db, "rooms", currentRoom, "answers"), orderBy("timestamp", "desc"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setResponses(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      return () => unsubscribe();
    }
  }, [view, currentRoom]);

  const handleLogin = async () => {
    try { await signInWithPopup(auth, googleProvider); } 
    catch (error) { 
      console.error("Login failed:", error); 
      alert(`로그인 실패: ${error.message}\n\n[확인사항]\n1. Firebase 콘솔(Authentication -> Sign-in method)에서 'Google' 제공업체가 사용 설정되어 있는지 확인해주세요.\n2. 테스트 환경이 localhost가 아닌 경우, 인증 도메인에 추가되어 있는지 확인해주세요.`);
    }
  };

  const startNewSession = () => {
    if (!groupInfo.id || !groupInfo.pw) return alert("사용할 그룹 ID와 비밀번호를 입력해주세요.");
    setView('canvas');
  };

  // CanvasBoard에서 '질문발행'을 눌렀을 때 실행됨
  const handlePublish = async (strokes, width, height, image) => {
    const roomId = generateRoomId(); // 9자리 번호 생성
    setBoardImage(image);
    setCurrentRoom(roomId);

    await setDoc(doc(db, "rooms", roomId), {
      strokes: JSON.stringify(strokes),
      width, height,
      authorId: user.uid,
      groupInfo: { id: groupInfo.id, pwHash: btoa(groupInfo.pw) }, // 임시 인코딩(추후 해싱 강화 가능)
      createdAt: new Date(),
      expiresAt: Date.now() + (24 * 60 * 60 * 1000) // 24시간 뒤 만료 (TTL 적용)
    });
    setView('session');
  };

  const closeSession = async () => {
    if(window.confirm("질문을 종료하시겠습니까? 데이터가 초기화됩니다.")){
      setView('dashboard');
      setCurrentRoom(null);
      setResponses([]);
    }
  };

  const exportData = () => {
    const dataToExport = responses.map(r => ({
      날짜: r.timestamp?.toDate().toLocaleString() || 'N/A',
      그룹ID: groupInfo.id,
      응답자: r.name,
      답변내용: r.answer,
      방번호: currentRoom
    }));
    downloadCSV(dataToExport, `PenQR_답변결과_${groupInfo.id}`);
  };

  if (!user) {
    return (
      <div style={{ width: '100vw', height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#f5f5f5' }}>
        <div style={{ padding: 40, background: '#fff', borderRadius: 20, boxShadow: '0 10px 25px rgba(0,0,0,0.1)', textAlign: 'center' }}>
          <h2>PenQR 관리자</h2>
          <p style={{ color: '#666', marginBottom: 30 }}>질문지를 생성하고 답변을 관리하세요.</p>
          <button onClick={handleLogin} style={{ padding: '12px 24px', background: '#4285F4', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}>Google로 시작하기</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* 유저 뱃지 */}
      <div style={{ position: 'absolute', top: 20, right: 20, display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.9)', padding: '5px 15px', borderRadius: 25, zIndex: 1000 }}>
        <img src={user.photoURL} alt="profile" style={{ width: 30, height: 30, borderRadius: '50%' }} />
        <span style={{ fontSize: 14 }}>{user.displayName}님</span>
        <button onClick={() => signOut(auth)} style={{ fontSize: 12, border: 'none', background: 'none', cursor: 'pointer', textDecoration: 'underline' }}>로그아웃</button>
      </div>

      {view === 'dashboard' && (
        <div style={{ padding: 50, maxWidth: 800, margin: '0 auto' }}>
          <h2>대시보드: 새 질문 만들기</h2>
          <div style={{ background: '#fff', padding: 20, borderRadius: 10, border: '1px solid #ddd', marginTop: 20 }}>
            <p>답변자들이 입력할 접속 정보를 설정하세요.</p>
            <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <input placeholder="그룹 ID (예: 1학년1반)" value={groupInfo.id} onChange={e => setGroupInfo({...groupInfo, id: e.target.value})} style={{ padding: 10, borderRadius: 5, border: '1px solid #ccc', flex: 1 }} />
              <input placeholder="비밀번호" type="password" value={groupInfo.pw} onChange={e => setGroupInfo({...groupInfo, pw: e.target.value})} style={{ padding: 10, borderRadius: 5, border: '1px solid #ccc', flex: 1 }} />
            </div>
            <button onClick={startNewSession} style={{ padding: '12px 24px', background: '#007bff', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', width: '100%' }}>판서 시작하기</button>
          </div>
        </div>
      )}

      {view === 'canvas' && <CanvasBoard onPublish={handlePublish} />}

      {view === 'session' && (
        <div style={{ width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', padding: 30, borderRadius: 20, display: 'flex', gap: 30, maxHeight: '90vh', maxWidth: '90vw' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 250 }}>
              {boardImage && <img src={boardImage} alt="preview" style={{ width: '100%', borderRadius: 8, marginBottom: 20, border: '1px solid #eee' }}/>}
              <QRCodeCanvas value={`${window.location.origin}/#/student?room=${currentRoom}`} size={160} />
              <h3 style={{ margin: '15px 0 5px' }}>방 번호: {currentRoom}</h3>
              <p style={{ margin: '0 0 15px', color: '#666', fontSize: 14, textAlign: 'center' }}>그룹ID: {groupInfo.id} / PW: {groupInfo.pw}</p>
              <button onClick={closeSession} style={{ padding: '10px 20px', background: '#ff4d4f', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', width: '100%', marginBottom: 10 }}>질문 종료</button>
            </div>
            <div style={{ width: 1, background: '#eee' }}></div>
            <div style={{ width: 350, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><MessageSquare size={18}/> 답변 목록 ({responses.length})</h4>
                <button onClick={exportData} style={{ padding: '5px 10px', fontSize: 12, background: '#28a745', color: '#fff', border: 'none', borderRadius: 5, cursor: 'pointer' }}>CSV 다운로드</button>
              </div>
              <div style={{ overflowY: 'auto', flex: 1, paddingRight: 5 }}>
                {responses.map(r => (
                  <div key={r.id} style={{ background: '#f8f9fa', padding: 12, borderRadius: 8, marginBottom: 10, border: '1px solid #eee', fontSize: 14, color: '#333' }}>
                    <strong>{r.name}</strong>: {r.answer}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherMain;
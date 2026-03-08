import React, { useState, useEffect } from 'react';
import { getStroke } from 'perfect-freehand';
import { db } from './firebase_conf';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';

const getSvgPathFromStroke = (stroke) => {
  if (!stroke.length) return "";
  const d = stroke.reduce((acc, [x0, y0], i, arr) => {
    const [x1, y1] = arr[(i + 1) % arr.length];
    acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    return acc;
  }, ["M", ...stroke[0], "Q"]);
  d.push("Z");
  return d.join(" ");
};

const StudentPortal = () => {
  const [boardData, setBoardData] = useState([]);
  const [boardSize, setBoardSize] = useState({ width: 1920, height: 1080 });
  const [roomId, setRoomId] = useState(null);
  const [roomInfo, setRoomInfo] = useState(null); // 서버에서 1번만 가져온 방 정보
  
  // 인증 및 폼 상태
  const [authInput, setAuthInput] = useState({ id: '', pw: '' });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [name, setName] = useState('');
  const [answer, setAnswer] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
    const id = searchParams.get('room') || hashParams.get('room');
    setRoomId(id);
  }, []);

  // 접속 시 데이터 딱 1번만 Fetch (비용 최적화)
  useEffect(() => {
    const fetchRoom = async () => {
      if (!roomId) return;
      const docSnap = await getDoc(doc(db, "rooms", roomId));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setRoomInfo(data);
        setBoardData(JSON.parse(data.strokes || "[]"));
        if (data.width && data.height) setBoardSize({ width: data.width, height: data.height });
      } else {
        alert("존재하지 않거나 만료된 질문지입니다.");
      }
    };
    fetchRoom();
  }, [roomId]);

  // 로컬 브라우저에서 비밀번호 검증 (서버 호출 없음)
  const handleAuth = () => {
    if (!roomInfo || !roomInfo.groupInfo) return;
    const { id, pwHash } = roomInfo.groupInfo;
    // TeacherMain에서 btoa()로 임시 해싱한 값과 비교
    if (authInput.id === id && btoa(authInput.pw) === pwHash) {
      setIsAuthenticated(true);
    } else {
      alert("그룹 ID 또는 비밀번호가 일치하지 않습니다.");
    }
  };

  const submit = async () => {
    if (!name || !answer) return alert("이름과 답변을 입력하세요!");
    await addDoc(collection(db, "rooms", roomId, "answers"), {
      name, answer, timestamp: serverTimestamp()
    });
    setSent(true);
  };

  if (!roomInfo) return <div style={{ textAlign: 'center', padding: 50 }}>로딩 중...</div>;

  // 비밀번호 입력 화면
  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: 400, margin: '50px auto', padding: 20, textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h2>PenQR 입장</h2>
        <p style={{ color: '#666', marginBottom: 20 }}>안내받은 접속 정보를 입력해주세요.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input placeholder="그룹 ID" value={authInput.id} onChange={e => setAuthInput({...authInput, id: e.target.value})} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          <input placeholder="비밀번호" type="password" value={authInput.pw} onChange={e => setAuthInput({...authInput, pw: e.target.value})} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          <button onClick={handleAuth} style={{ padding: 15, borderRadius: 8, border: 'none', background: '#007bff', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>입장하기</button>
        </div>
      </div>
    );
  }

  // 판서 확인 및 답변 화면
  return (
    <div style={{ padding: 20, maxWidth: 500, margin: '0 auto', fontFamily: 'sans-serif', backgroundColor: '#fff', minHeight: '100vh', boxSizing: 'border-box', color: '#333' }}>
      <h3 style={{ textAlign: 'center', margin: '0 0 20px' }}>선생님의 질문</h3>
      <div style={{ background: '#fff', border: '1px solid #ddd', borderRadius: 10, marginBottom: 20, height: 200, overflow: 'hidden' }}>
        <svg viewBox={`0 0 ${boardSize.width} ${boardSize.height}`} preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: '100%' }}>
          {boardData.map((s, i) => (
            <path key={i} d={getSvgPathFromStroke(getStroke(s.points, { size: s.tool === 'eraser' ? 20 : 5 }))} fill={s.tool === 'eraser' ? '#fff' : '#000'} />
          ))}
        </svg>
      </div>

      {!sent ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input placeholder="본인 이름 (또는 식별 ID)" value={name} onChange={e => setName(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          <textarea placeholder="답변을 입력하세요" value={answer} onChange={e => setAnswer(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', height: 100 }} />
          <button onClick={submit} style={{ padding: 15, borderRadius: 8, border: 'none', background: '#28a745', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>답변 보내기</button>
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: 20, background: '#e9f7ef', borderRadius: 10, color: '#155724' }}>🎉 성공적으로 답변을 전송했습니다!</div>
      )}
    </div>
  );
};

export default StudentPortal;
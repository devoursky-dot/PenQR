// 9자리 고유 방 번호 생성 (예: 482-910-537)
export const generateRoomId = () => {
  const num = Math.floor(100000000 + Math.random() * 900000000).toString();
  return `${num.slice(0, 3)}-${num.slice(3, 6)}-${num.slice(6, 9)}`;
};

// JSON 데이터를 CSV 파일로 다운로드
export const downloadCSV = (data, filename) => {
  if (!data || !data.length) return alert("출력할 데이터가 없습니다.");
  
  const headers = Object.keys(data[0]).join(",");
  const rows = data.map(obj => 
    Object.values(obj).map(val => `"${String(val).replace(/"/g, '""')}"`).join(",")
  ).join("\n");
  
  const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + headers + "\n" + rows;
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
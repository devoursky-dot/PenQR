import React from 'react';
import TeacherMain from './TeacherMain';
import StudentPortal from './StudentPortal';

function App() {
  // URL에 'student'가 포함되어 있으면 학생용 화면, 아니면 선생님용 화면 렌더링
  const isStudent = window.location.href.includes('student');
  return isStudent ? <StudentPortal /> : <TeacherMain />;
}
export default App;

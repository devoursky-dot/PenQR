import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { getStroke } from 'perfect-freehand';
import { Pencil, Eraser, Trash2, Share2, Undo, Redo, Maximize, Minimize } from 'lucide-react';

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

const colorPalette = [
  '#000000', '#333333', '#666666', '#999999', '#FFFFFF', '#FF0000', '#FFA500', '#FFFF00', '#008000', '#0000FF',
  '#4B0082', '#800080', '#FFC0CB', '#A52A2A', '#00FFFF', '#008080', '#000080', '#808000', '#800000', '#FF00FF'
];

const CanvasBoard = ({ onPublish }) => {
  const [history, setHistory] = useState([[]]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [dpr, setDpr] = useState(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const strokes = history[currentStep];
  const strokesRef = useRef([]);
  const [tool, setTool] = useState('pen');
  const [penColor, setPenColor] = useState('#000000');
  const [penWidth, setPenWidth] = useState(5);
  const [showPenSettings, setShowPenSettings] = useState(false);
  const staticCanvasRef = useRef(null);
  const activeCanvasRef = useRef(null);
  const isDrawing = useRef(false);
  const currentPoints = useRef([]);
  const [isDrawingNow, setIsDrawingNow] = useState(false);

  const isMobile = windowSize.width < 768;
  const btnStyle = isMobile ? { padding: 6, border: 'none', background: 'none', cursor: 'pointer', color: '#000' } : { padding: 10, border: 'none', background: 'none', cursor: 'pointer', color: '#000' };
  const activeBtnStyle = isMobile ? { padding: 6, border: 'none', background: '#ddd', borderRadius: 8, cursor: 'pointer' } : { padding: 10, border: 'none', background: '#ddd', borderRadius: 8, cursor: 'pointer' };
  const shareBtnStyle = isMobile ? { display: 'flex', alignItems: 'center', gap: 5, padding: '8px 12px', fontSize: 13, background: '#007bff', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 'bold' } : { display: 'flex', alignItems: 'center', gap: 5, padding: '10px 15px', background: '#007bff', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 'bold' };
  const iconSize = isMobile ? 18 : 24;

  const frameRect = useMemo(() => {
    const { width, height } = windowSize;
    const targetRatio = 16 / 9;
    const padding = 40;
    const availW = width - padding;
    const availH = height - padding;
    if (availW <= 0 || availH <= 0) return { x: 0, y: 0, width: 0, height: 0 };
    let frameW, frameH;
    if (availW / availH > targetRatio) {
      frameH = availH; frameW = frameH * targetRatio;
    } else {
      frameW = availW; frameH = frameW / targetRatio;
    }
    return { x: (width - frameW) / 2, y: (height - frameH) / 2, width: frameW, height: frameH };
  }, [windowSize]);

  useEffect(() => {
    const handleResize = () => { setWindowSize({ width: window.innerWidth, height: window.innerHeight }); setDpr(window.devicePixelRatio || 1); };
    const handleFullScreenChange = () => setIsFullScreen(!!document.fullscreenElement);
    window.addEventListener('resize', handleResize);
    document.addEventListener('fullscreenchange', handleFullScreenChange);
    return () => { window.removeEventListener('resize', handleResize); document.removeEventListener('fullscreenchange', handleFullScreenChange); };
  }, []);

  useEffect(() => { redrawAll(); }, [windowSize, dpr]);
  useEffect(() => { strokesRef.current = strokes; redrawAll(); }, [strokes]);

  const drawStroke = (ctx, stroke) => {
    if (!stroke.points.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(frameRect.x, frameRect.y, frameRect.width, frameRect.height);
    ctx.clip();
    const size = stroke.tool === 'eraser' ? 25 : (stroke.width || 5);
    const color = stroke.tool === 'eraser' ? '#fff' : (stroke.color || '#000');
    const outline = getStroke(stroke.points, { size });
    const path = new Path2D(getSvgPathFromStroke(outline));
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.restore();
  };

  const redrawAll = useCallback(() => {
    if (!staticCanvasRef.current) return;
    const ctx = staticCanvasRef.current.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, staticCanvasRef.current.width, staticCanvasRef.current.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    strokesRef.current.forEach(s => drawStroke(ctx, s));
  }, [dpr, frameRect]);

  const drawCurrent = useCallback(() => {
    if (!activeCanvasRef.current) return;
    const ctx = activeCanvasRef.current.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, activeCanvasRef.current.width, activeCanvasRef.current.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStroke(ctx, { points: currentPoints.current, tool, color: penColor, width: penWidth });
  }, [tool, dpr, penColor, penWidth, frameRect]);

  const onPointerDown = (e) => {
    setIsDrawingNow(true); setShowPenSettings(false); isDrawing.current = true;
    e.target.setPointerCapture(e.pointerId);
    currentPoints.current = [[e.clientX, e.clientY, e.pressure]];
    requestAnimationFrame(drawCurrent);
  };

  const onPointerMove = (e) => {
    if (!isDrawing.current) return;
    currentPoints.current.push([e.clientX, e.clientY, e.pressure]);
    requestAnimationFrame(drawCurrent);
  };

  const onPointerUp = () => {
    setIsDrawingNow(false); isDrawing.current = false;
    const newPoints = [...currentPoints.current];
    if (newPoints.length > 0) {
      const newStroke = { points: newPoints, tool, color: penColor, width: penWidth };
      const newStrokes = [...strokes, newStroke];
      strokesRef.current = newStrokes;
      const ctx = staticCanvasRef.current.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); 
      drawStroke(ctx, newStroke);
      const newHistory = history.slice(0, currentStep + 1);
      newHistory.push(newStrokes);
      setHistory(newHistory);
      setCurrentStep(newHistory.length - 1);
    }
    currentPoints.current = [];
    drawCurrent(); 
  };

  const handleUndo = () => { if (currentStep > 0) setCurrentStep(prev => prev - 1); };
  const handleRedo = () => { if (currentStep < history.length - 1) setCurrentStep(prev => prev + 1); };
  const handleClear = () => { if (strokes.length === 0) return; const newHistory = history.slice(0, currentStep + 1); newHistory.push([]); setHistory(newHistory); setCurrentStep(newHistory.length - 1); };
  const toggleFullScreen = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(e=>console.log(e)); else document.exitFullscreen().catch(e=>console.log(e)); };

  const handlePublish = () => {
    let boardImage = null;
    if (staticCanvasRef.current) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = frameRect.width * dpr;
      tempCanvas.height = frameRect.height * dpr;
      const tCtx = tempCanvas.getContext('2d');
      tCtx.drawImage(staticCanvasRef.current, frameRect.x * dpr, frameRect.y * dpr, frameRect.width * dpr, frameRect.height * dpr, 0, 0, tempCanvas.width, tempCanvas.height);
      boardImage = tempCanvas.toDataURL();
    }
    // 부모 컴포넌트(TeacherMain)로 데이터 전달
    onPublish(strokes, frameRect.width, frameRect.height, boardImage);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', background: '#eee' }}>
      <canvas ref={staticCanvasRef} width={windowSize.width * dpr} height={windowSize.height * dpr} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#fff', touchAction: 'none' }} />
      <canvas ref={activeCanvasRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} width={windowSize.width * dpr} height={windowSize.height * dpr} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'transparent', touchAction: 'none' }} />
      <div style={{ position: 'absolute', width: frameRect.width, height: frameRect.height, top: frameRect.y, left: frameRect.x, border: '2px dashed rgba(0, 0, 0, 0.2)', borderRadius: '8px', boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.05)', pointerEvents: 'none', zIndex: 5 }} />
      
      <div style={{ position: 'absolute', bottom: isMobile ? 20 : 50, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: isMobile ? 4 : 10, background: '#fff', padding: isMobile ? '8px 12px' : '10px 20px', borderRadius: 30, boxShadow: '0 4px 20px rgba(0,0,0,0.15)', zIndex: 100, opacity: isDrawingNow ? 0.1 : 1, pointerEvents: isDrawingNow ? 'none' : 'auto', transition: 'opacity 0.2s', maxWidth: '98vw', overflowX: 'auto', whiteSpace: 'nowrap', scrollbarWidth: 'none' }}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <button onClick={() => { if (tool === 'pen') setShowPenSettings(!showPenSettings); else { setTool('pen'); setShowPenSettings(false); } }} style={tool === 'pen' ? activeBtnStyle : btnStyle}>
            <Pencil size={iconSize} color={tool === 'pen' ? penColor : '#000'} />
          </button>
          {showPenSettings && (
            <div style={{ position: 'absolute', bottom: '120%', left: '50%', transform: 'translateX(-50%)', background: '#fff', padding: 15, borderRadius: 15, boxShadow: '0 5px 20px rgba(0,0,0,0.2)', width: 220, zIndex: 110 }}>
              <div style={{marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5}}><span style={{fontSize: 12}}>두께: {penWidth}</span><input type="range" min="1" max="50" value={penWidth} onChange={(e) => setPenWidth(parseInt(e.target.value))} style={{width: '100%', cursor: 'pointer'}} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                {colorPalette.map(c => <div key={c} onClick={() => setPenColor(c)} style={{ backgroundColor: c, width: 24, height: 24, borderRadius: '50%', border: penColor === c ? '2px solid #007bff' : '1px solid #ddd', cursor: 'pointer' }} />)}
              </div>
            </div>
          )}
        </div>
        <button onClick={() => setTool('eraser')} style={tool === 'eraser' ? activeBtnStyle : btnStyle}><Eraser size={iconSize} /></button>
        <button onClick={handleClear} style={btnStyle}><Trash2 size={iconSize} /></button>
        <div style={{ width: 1, background: '#eee' }} />
        <button onClick={handleUndo} disabled={currentStep === 0} style={btnStyle}><Undo size={iconSize} color={currentStep === 0 ? '#ccc' : '#000'}/></button>
        <button onClick={handleRedo} disabled={currentStep === history.length - 1} style={btnStyle}><Redo size={iconSize} color={currentStep === history.length - 1 ? '#ccc' : '#000'}/></button>
        <div style={{ width: 1, background: '#eee' }} />
        <button onClick={toggleFullScreen} style={btnStyle}>{isFullScreen ? <Minimize size={iconSize} /> : <Maximize size={iconSize} />}</button>
        <button onClick={handlePublish} style={shareBtnStyle}><Share2 size={iconSize} /> 질문발행</button>
      </div>
    </div>
  );
};

export default CanvasBoard;
import { useRef, type PointerEvent } from 'react';

const HandwritingCanvas = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    // Gets the relative pointer position;
    // accounts for border width that the canvas may have
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const onPenDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const point = getPoint(e);
    if (!canvas || !point) return;

    drawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);

    const context = canvas.getContext("2d");
    if (!context) return;

    context.beginPath();
    context.moveTo(point.x, point.y);
  };

  const onPenMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.preventDefault();

    const point = getPoint(e);
    const context = canvasRef.current?.getContext('2d');
    if (!point || !context) return;

    context.lineWidth = 4;
    context.fillStyle = 'text-zinc-300';
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const onPenUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div>
      <canvas
        className='bg-zinc-950/50 rounded-lg backdrop-blur-xs stroke-zinc-300'
        ref={canvasRef}
        width={256}
        height={256}
        aria-label="Chinese handwriting drawing canvas"
        onPointerDown={onPenDown}
        onPointerMove={onPenMove}
        onPointerUp={onPenUp}
        onPointerCancel={onPenUp}
        style={{
          touchAction: 'none',
          cursor: 'crosshair',
        }}
      />
      <button type="button" onClick={clearCanvas}>
        Clear
      </button>
    </div>
  );
};

export default HandwritingCanvas;

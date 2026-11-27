import { useRef, type PointerEvent } from 'react';
import colors from 'tailwindcss/colors';

const HandwritingCanvas = () => {
  const CANVAS_SIZE = { WIDTH: 256, HEIGHT: 256 };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isPenDown = useRef(false);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    // Gets the relative pointer position;
    // scales to handle size differences between the canvas and its rect
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  /**
   * Releases pen and stops drawing
   */
  const onPenUp = () => {
    isPenDown.current = false;
  };

  /**
   * Begins drawing strokes on the canvas
   * @param e Click input event
   */
  const onPenDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const point = getPoint(e);
    if (!canvas || !point) return;

    // Tracks the pen position even when it exits the canvas;
    // needed for detecting the exit and releasing the pen
    canvas.setPointerCapture(e.pointerId); 
    isPenDown.current = true;
    
    // Begins drawing
    const context = canvas.getContext('2d');
    if (!context) return;
    context.beginPath();
    context.moveTo(point.x, point.y);
  };

  /**
   * Draws strokes on the canvas if the pen is down. 
   * Automatically releases the if the pen exits the canvas
   * @param e Click input event
   */
  const onPenMove = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isPenDown.current) return;
    const point = getPoint(e);
    const context = canvasRef.current?.getContext('2d');
    if (!point || !context) return;

    // Stops drawing after exiting canvas
    if (
      point.x < 0 ||
      point.x > CANVAS_SIZE.WIDTH ||
      point.y < 0 ||
      point.y > CANVAS_SIZE.HEIGHT
    )
      onPenUp();

    // Continues drawing
    context.lineWidth = 4;
    context.strokeStyle = colors.zinc[300];
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  /**
   * Clears all strokes on the canvas
   */
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div>
      <canvas
        className="bg-zinc-950/50 rounded-lg backdrop-blur-xs 
          text-blue-500 cursor-crosshair"
        ref={canvasRef}
        width={CANVAS_SIZE.WIDTH}
        height={CANVAS_SIZE.HEIGHT}
        aria-label="Chinese handwriting drawing canvas"
        onPointerDown={onPenDown}
        onPointerMove={onPenMove}
        onPointerUp={onPenUp}
        onPointerCancel={onPenUp}
      />
      <button type="button" onClick={clearCanvas}>
        Clear
      </button>
    </div>
  );
};

export default HandwritingCanvas;

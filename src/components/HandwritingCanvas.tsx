import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent,
  type Ref,
} from 'react';
import { HandwritingCanvasHandle } from '@utils/types';

interface HandwritingCanvasProps {
  ref?: Ref<HandwritingCanvasHandle>;
  handleRecognize: () => void;
}

const CANVAS_SIZE = { WIDTH: 128, HEIGHT: 128 };
const canvasPenColor = getComputedStyle(
  document.documentElement
).getPropertyValue('--color-theme-200');
const canvasGridColor = getComputedStyle(
  document.documentElement
).getPropertyValue('--color-theme-800');

const HandwritingCanvas = (props: HandwritingCanvasProps) => {
  const { ref, handleRecognize } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isPenDown = useRef(false);

  /**
   * Draws dotted grid lines on context
   * @param context Canvas context to draw grid lines
   */
  const drawGuideLine = (context: CanvasRenderingContext2D) => {
    // Saves stroke presets to prevent grid line settings from overwriting
    context.save();
    context.beginPath();

    // Grid line settings
    context.lineWidth = 2;
    context.strokeStyle = canvasGridColor;
    context.setLineDash([12, 8]); // Dash length, gap length

    // Lines from drawn away from center for radial symmetry
    // Horizontal line
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(0, CANVAS_SIZE.HEIGHT / 2);
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(CANVAS_SIZE.WIDTH, CANVAS_SIZE.HEIGHT / 2);

    // Vertical line
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(CANVAS_SIZE.WIDTH / 2, 0);
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT);

    // Diagonal lines
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(0, 0);
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(CANVAS_SIZE.WIDTH, CANVAS_SIZE.HEIGHT);

    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(CANVAS_SIZE.WIDTH, 0);
    context.moveTo(CANVAS_SIZE.WIDTH / 2, CANVAS_SIZE.HEIGHT / 2);
    context.lineTo(0, CANVAS_SIZE.HEIGHT);

    context.stroke();
    context.restore();
  };

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;

    context.lineWidth = 8;
    context.strokeStyle = canvasPenColor;
    context.save();

    drawGuideLine(context);
  }, [canvasRef]);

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
    // Prevents bug where dragging the pen outside of the canvas causes jerky
    // writing
    if (
      point.x < 0 ||
      point.x > CANVAS_SIZE.WIDTH ||
      point.y < 0 ||
      point.y > CANVAS_SIZE.HEIGHT
    )
      onPenUp();

    // Continues drawing
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  /**
   * Clears all strokes on the canvas
   */
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      drawGuideLine(context);
    }
  };

  useImperativeHandle(ref, () => {
    return {
      getPaddleInput: () => {
        const context = canvasRef?.current?.getContext('2d');
        if (!context) return null;
        context.closePath();

        const pixels = context.getImageData(
          0,
          0,
          CANVAS_SIZE.WIDTH,
          CANVAS_SIZE.HEIGHT
        );
        return {
          width: CANVAS_SIZE.WIDTH,
          height: CANVAS_SIZE.HEIGHT,
          data: Uint8Array.from(pixels.data),
        };
      },
    };
  }, []);

  return (
    <div
      className="max-sm:mb-14 w-50 p-2 flex flex-col gap-2 
        bg-theme-800 rounded-lg border-2 border-solid border-theme-700/30"
    >
      <canvas
        className="bg-theme-900 rounded-lg backdrop-blur-xs 
          cursor-crosshair"
        ref={canvasRef}
        width={CANVAS_SIZE.WIDTH}
        height={CANVAS_SIZE.HEIGHT}
        aria-label="Chinese handwriting drawing canvas"
        onPointerDown={onPenDown}
        onPointerMove={onPenMove}
        onPointerUp={onPenUp}
        onPointerCancel={onPenUp}
      />
      <div
        className="flex justify-between gap-2
          *:button *:py-1.5 *:cursor-pointer 
          *:transition-colors *:duration-300 
          *:hover:bg-rose-500 *:active:bg-rose-600"
      >
        <button className="bg-theme-950/50" onClick={clearCanvas}>
          Clear
        </button>
        <button className="bg-rose-600" onClick={handleRecognize}>
          Recognize
        </button>
      </div>
    </div>
  );
};

export default HandwritingCanvas;

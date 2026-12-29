import BuyIcon from "@/components/BuyIcon";

// Zoom out / percent / zoom in for the header of the PDF and form pages. Desktop only (hidden in customer.css);
// the percent goes back to 100%.
export default function ZoomTools({ zoom, steps, onZoom }) {
  const smaller = steps.findLast((s) => s < zoom);
  const bigger = steps.find((s) => s > zoom);
  return (
    <span className="sp-zoom" role="group" aria-label="Zoom">
      <button type="button" className="sp-back" aria-label="Zoom out" title="Zoom out" disabled={!smaller} onClick={() => onZoom(smaller)}><BuyIcon name="zoomOut" size={24} /></button>
      <button type="button" className="sp-back" aria-label={`Zoom ${zoom * 100}%, reset to 100%`} title="Reset to 100%" onClick={() => onZoom(1)}>{zoom * 100}%</button>
      <button type="button" className="sp-back" aria-label="Zoom in" title="Zoom in" disabled={!bigger} onClick={() => onZoom(bigger)}><BuyIcon name="zoomIn" size={24} /></button>
    </span>
  );
}

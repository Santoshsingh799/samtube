export default function Brand() {
  return (
    <a className="brand" href="#/" aria-label="SamTube home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" focusable="false">
          <path d="M12 8.5a1.5 1.5 0 0 0-2.25 1.3v12.4a1.5 1.5 0 0 0 2.25 1.3l10-6.2a1.5 1.5 0 0 0 0-2.6z" />
        </svg>
      </span>
      <span className="brand-word">Sam<span>Tube</span></span>
    </a>
  );
}

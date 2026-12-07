function Spinner({ label }) {
  return (
    <>
      <span className="es-spinner" aria-hidden="true" />
      {label && <span className="visually-hidden">{label}</span>}
    </>
  );
}

export default Spinner;

export default function Toast({ message }) {
  return message ? <div className="toast glass">{message}</div> : null;
}
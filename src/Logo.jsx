export default function Logo({ className = "logo" }) {
  return (
    <img src="/logo.png" alt="C4US - Challenge for us" className={className}
         width="180" height="72" />
  );
}
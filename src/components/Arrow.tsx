export default function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 16 16"
      fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
      className="inline-block align-[-0.15em]">
      <path d={back ? "M14 8H2m5-5L2 8l5 5" : "M2 8h12M9 3l5 5-5 5"} />
    </svg>
  );
}

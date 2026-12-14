import type { CollectionEntry } from "astro:content";

type Measurements = NonNullable<CollectionEntry<"work">["data"]["benchmark"]>;

export default function Benchmark({ data }: { data: Measurements }) {
  return (
    <div className="flex h-full flex-col justify-center bg-bg px-[7%] py-5 text-sm text-ink-secondary">
      <div className="mx-auto w-full max-w-[32rem]">
        <p className="font-medium text-ink">{data.model} · {data.context}</p>
        <p className="mt-3 text-ink">
          <strong className="text-[2rem] font-medium leading-none tracking-tight sm:text-[2.75rem]">{data.structured}</strong> tok/s
        </p>
        <p className="mt-1">Peak structured decoding</p>
        <p>Conversation: {data.conversation} tok/s</p>
        <p className="mono-data mt-4 border-t border-border pt-3">{data.hardware}<br />{data.host}</p>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A68: an instructor's name that opens their public profile (/instructors/:id).
 * `nested` = the name sits inside another link (a whole course card): then it is a span with link behaviour,
 * because a link inside a link is not valid HTML.
 */
export function InstructorName({
  id,
  name,
  className,
  nested,
}: {
  id?: string | null;
  name: string;
  className?: string;
  nested?: boolean;
}) {
  const router = useRouter();
  if (!id) return <span className={className}>{name}</span>;
  const href = `/instructors/${id}`;
  const cls = cn("relative z-[1] cursor-pointer transition-colors hover:text-lb-orange hover:underline", className);
  if (!nested) {
    return (
      <Link href={href} className={cls} title={`${name} — instructor profile`}>
        {name}
      </Link>
    );
  }
  const go = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    router.push(href);
  };
  return (
    <span
      role="link"
      tabIndex={0}
      title={`${name} — instructor profile`}
      onClick={go}
      onKeyDown={(e) => {
        if (e.key === "Enter") go(e);
      }}
      className={cls}
    >
      {name}
    </span>
  );
}

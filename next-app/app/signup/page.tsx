import { Workspace } from "@/components/accountant/workspace"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string | string[] }>
}) {
  return (
    <Workspace
      initialMode="signup"
      initialJoin={(await searchParams).intent === "join"}
    />
  )
}

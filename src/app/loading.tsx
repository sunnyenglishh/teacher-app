import NanheGuruLoader from "@/components/NanheGuruLoader";

export default function Loading() {
  return (
    <NanheGuruLoader
      progress={0}
      ready={false}
      lang="hi"
      failed={false}
      firstLaunch={true}
    />
  );
}

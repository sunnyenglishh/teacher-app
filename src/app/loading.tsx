import { StudyingLoader } from "@/components/StudyingLoader";

export default function Loading() {
  return (
    <div className="h-dvh w-full">
      <StudyingLoader
        message="पढ़ाई की दुनिया तैयार हो रही है..."
        subMessage="बस एक पल रुकिए!"
      />
    </div>
  );
}

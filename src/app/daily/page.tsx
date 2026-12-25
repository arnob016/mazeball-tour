import { dailyId } from "~/game/endless";
import { Endless } from "../_components/Endless";

export const dynamic = "force-dynamic";

export default function Daily() {
  const id = dailyId();
  return <Endless key={id} daily={id} />;
}

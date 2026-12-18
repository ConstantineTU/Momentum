import { type TabChannel, tabMessageSchema } from "@momentum/core";

export function createTabChannel(): TabChannel {
  const channel = new BroadcastChannel("momentum");

  return {
    send: (message) => channel.postMessage(message),
    subscribe(listener) {
      const receive = ({ data }: MessageEvent<unknown>) => {
        // A tab with another version of the app may say something else.
        const message = tabMessageSchema.safeParse(data);
        if (message.success) listener(message.data);
      };
      channel.addEventListener("message", receive);
      return () => channel.removeEventListener("message", receive);
    },
  };
}

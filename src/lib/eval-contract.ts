/** Exact JSON the Acciojob eval harness expects. */

export function evalStartResponse(conversationId: string, texts: string[]) {
  return {
    conversation_id: conversationId,
    messages: texts.map((text) => ({ text })),
  };
}

export function evalMessageResponse(texts: string[]) {
  return {
    messages: texts.map((text) => ({ text })),
  };
}

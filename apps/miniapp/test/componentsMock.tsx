import type { PropsWithChildren } from "react";

function createTag(tag: keyof JSX.IntrinsicElements) {
  return function MockTag(props: PropsWithChildren<Record<string, unknown>>) {
    const { children, ...rest } = props;
    return React.createElement(tag, rest, children);
  };
}

import React from "react";

export const View = createTag("div");
export const Text = createTag("span");
export const Image = createTag("img");
export const Button = createTag("button");
export const ScrollView = createTag("div");
export const Camera = createTag("div");

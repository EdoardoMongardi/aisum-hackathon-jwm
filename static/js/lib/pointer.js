// True on a laptop or desktop with a mouse or trackpad, where "tap" and "finger" read wrong.
// False on phones, tablets and anywhere matchMedia is missing (tests run in Node).
export const MOUSE = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;

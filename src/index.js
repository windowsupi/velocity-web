export { Component, defineComponent, createComponent } from './core/component.js';
export { Router, createRouter } from './core/router.js';
export { Signal, effect, Computed, computed, Store, createStore, ReactiveArray, reactiveArray } from './core/reactive.js';
export { HttpClient, createHttpClient } from './http/client.js';
export { Validator, createValidator, validate } from './utils/validation.js';
export * from './utils/dom.js';
export * from './animation/animate.js';
export * from './storage/storage.js';
export * from './utils/helpers.js';

export default {
  Component,
  defineComponent,
  createComponent,
  Router,
  createRouter,
  Signal,
  effect,
  Computed,
  computed,
  Store,
  createStore,
  ReactiveArray,
  reactiveArray,
  HttpClient,
  createHttpClient,
  Validator,
  createValidator,
  validate
};

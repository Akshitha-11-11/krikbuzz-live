import { create } from "zustand";

import type {
  Prediction
} from "@/types/prediction";

interface PredictionStore {
  predictions: Prediction[];

  addPrediction: (
    prediction: Prediction
  ) => void;

  replaceHistory: (
    predictions: Prediction[]
  ) => void;

  clearPredictions: () => void;
}

export const usePredictionStore =
  create<PredictionStore>((set) => ({
    predictions: [],

    addPrediction: (prediction) =>
      set((state) => ({
        predictions: [
          ...state.predictions.filter(
            item => item.id !== prediction.id
          ),
          prediction
        ].slice(-200)
      })),

    replaceHistory: (predictions) =>
      set({
        predictions: predictions.slice(0, 50)
      }),

    clearPredictions: () =>
      set({
        predictions: []
      })
  }));
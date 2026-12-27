// The training run behind the loss curve and the samples shown before anyone presses Generate.
// serve/export_run.py in the gpt2-from-scratch repo rebuilds this file from your training log.
window.RUN = {
  tokensPerStep: 524288,
  lastStep: 19072,
  // Validation loss every 250 steps. The last value is the final step.
  every: 250,
  loss: [10.947, 6.135, 5.271, 4.569, 4.105, 3.917, 3.779, 3.692, 3.642, 3.585, 3.552, 3.512, 3.482, 3.467, 3.438, 3.411, 3.392, 3.38, 3.367, 3.346, 3.335, 3.32, 3.32, 3.304, 3.294, 3.28, 3.265, 3.259, 3.251, 3.244, 3.232, 3.228, 3.225, 3.217, 3.206, 3.199, 3.194, 3.188, 3.184, 3.178, 3.178, 3.166, 3.158, 3.157, 3.149, 3.146, 3.142, 3.136, 3.133, 3.127, 3.122, 3.118, 3.114, 3.11, 3.106, 3.103, 3.099, 3.097, 3.096, 3.093, 3.09, 3.084, 3.082, 3.081, 3.078, 3.078, 3.075, 3.073, 3.07, 3.067, 3.065, 3.065, 3.064, 3.063, 3.063, 3.062, 3.056, 3.056],
  // Text the training script printed for one fixed prompt.
  recorded: {
    prompt: "Hello, I'm a language model,",
    samples: [
      { step: 250, tokens: [" and", " a", " major", ".", " \"", "The", " way", " and", " a", " little", " word", " will", " the", " same", ",", " and", " the", " day", " can", " be", " a", " the", " person"] },
      { step: 1000, tokens: [" but", " it", " is", " very", " nice", " to", " do", " with", " an", " idea", " from", " the", " Latin", " word", " ”", ",", " and", " a", " person", " of", " the", " word", " or"] },
      { step: 4000, tokens: [" so", " it", " is", " very", " useful", " to", " see", " how", " well", " we", " make", " it", " fit", ".", " I", " think", " it", " is", " good", " to", " see", " how", " much", " they"] },
      { step: 19072, tokens: [" so", " you", "'re", " probably", " thinking", ",", " why", " haven", "'t", " you", "?", " When", " you", " look", " at", " a", " language", " model", ",", " you", " might", " say", ","] },
    ],
  },
};

# Introduction

Hanzi Dict is a simple OCR dictionary extension that allows users to define
Chinese characters and phrases quickly with ease. It is, however, not a
translating service. Rather, it is primarily designed for learners or for those
with language attrition to refine their familiarity with Chinese by sifting
through the meanings of each word to synthesize their overall translation.

## Usage

The dictionary is relatively easy to use - the extension opens a search query
that allows users to retrieve their definitions. For phrases not found in the
dictionary, the input is segmented into is components for users to individually
check their definitions.

## Features

- CEDICT Dictionary lookup
- Paddle OCR detection for reading input from clipboard or handwriting canvas

> [!WARNING] I am still reviewing the code for PaddleOCR, especially the content 
> in `paddleocrHandler` that I do not fully understand. There may be stuff gone 
> awry. Use at your own risk. I'll update this once I am fully aware of the 
> logic.

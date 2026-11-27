# JavaScript from Zero

:::learn
- What a program is, and how JavaScript reads it
- Values, variables, and the main types of data
- Making decisions with `if`, and repeating things with loops
- Functions: reusable recipes
- Arrays (lists) and objects (labelled boxes)
:::

If you've never programmed before, this station is for you. If you already know JavaScript basics, skim the "Remember" list and jump ahead.

## What is a program?

A **program** is a list of instructions the computer follows **from top to bottom**, one line at a time.

:::analogy Think of a recipe
"Boil water. Add rice. Wait 12 minutes. If the water is gone, turn off the stove." A program is a recipe written so precisely that a computer, which has zero common sense, can follow it.
:::

```js
console.log("Step 1");
console.log("Step 2");
console.log("Step 3");
```

Run it with `node file.js` and you'll see the three lines in order.

Lines starting with `//` are **comments**: notes for humans that the computer ignores.

```js
// This line is a comment. Use comments to explain WHY, not what.
```

## Values and types

A **value** is a piece of data. The main kinds (types):

| Type | Examples | Used for |
|---|---|---|
| **String** (text) | `"Asha"`, `'hello'`, `` `Hi ${name}` `` | Names, emails, messages |
| **Number** | `42`, `3.14`, `-7` | Prices, ages, counts |
| **Boolean** | `true`, `false` | Yes/no answers: is the user logged in? |
| **null** | `null` | "Deliberately empty" |
| **undefined** | `undefined` | "Not set yet" |
| **Array** | `[1, 2, 3]` | Lists |
| **Object** | `{ name: "Asha", age: 26 }` | Things with named properties |

```js
console.log(typeof "hi");    // "string"
console.log(typeof 42);      // "number"
console.log(typeof true);    // "boolean"
```

## Variables: named boxes

A **variable** is a box with a label that holds a value.

```js
const name = "Asha";      // const: the box can't be given a new value
let score = 0;            // let: the value can change later
score = score + 10;       // now 10
score += 5;               // shortcut for score = score + 5 → 15

console.log(name, score); // Asha 15
```

:::key Use const by default
Use **`const`** unless you know the value will change; then use **`let`**. You'll see **`var`** in old code: avoid it, it has confusing rules.
:::

### Working with text (strings)

```js
const first = "Asha";
const last = "Verma";

const full = first + " " + last;                 // joining with +
const greeting = `Hello, ${first}! You have ${3 + 2} messages.`;   // template string: backticks + ${}

console.log(full.length);          // 10 (number of characters)
console.log(full.toUpperCase());   // "ASHA VERMA"
console.log(full.includes("Ver")); // true
console.log("  hi  ".trim());      // "hi"
```

### Working with numbers

```js
const price = 499;
const qty = 3;
const total = price * qty;          // 1497
const withTax = total * 1.18;       // 1766.46
const rounded = Math.round(withTax);   // 1766

console.log(10 / 3);       // 3.3333...
console.log(10 % 3);       // 1  (the remainder: "modulo")
console.log(Number("42")); // 42 (text → number)
```

## Making decisions: if / else

```js
const age = 17;

if (age >= 18) {
  console.log("You can vote");
} else if (age >= 16) {
  console.log("Almost there!");
} else {
  console.log("Too young to vote");
}
```

### Comparisons and logic

| Operator | Means | Example → result |
|---|---|---|
| `===` | equal (value **and** type) | `5 === 5` → `true`, `5 === "5"` → `false` |
| `!==` | not equal | `3 !== 4` → `true` |
| `>` `<` `>=` `<=` | greater / smaller | `10 >= 10` → `true` |
| `&&` | AND: both must be true | `isLoggedIn && isAdmin` |
| `\|\|` | OR: at least one true | `isAdmin \|\| isOwner` |
| `!` | NOT: flips true/false | `!isBanned` |

:::warn Always use === (three equals)
`==` (two equals) converts types before comparing, so `"5" == 5` is `true`. That causes sneaky bugs. Use `===` and `!==` always.
:::

### Truthy and falsy

In an `if`, JavaScript treats some values as "false-ish" (**falsy**): `false`, `0`, `""` (empty text), `null`, `undefined`, `NaN`. **Everything else is truthy**, including `"0"`, `[]` and `{}`.

```js
const username = "";
if (!username) console.log("Please enter a username");   // runs, because "" is falsy
```

## Repeating things: loops

```js
// for loop: start; keep going while; after each round
for (let i = 1; i <= 5; i++) {
  console.log("Push-up number", i);
}

// while loop: keep going while a condition is true
let balance = 1000;
while (balance > 0) {
  balance -= 300;
  console.log("Balance:", balance);
}

// for...of: go through every item in a list
const fruits = ["apple", "mango", "banana"];
for (const fruit of fruits) {
  console.log(fruit);
}
```

## Functions: reusable recipes

A **function** is a named set of instructions you can run whenever you want. It can take **inputs** (parameters) and give back an **output** (return value).

:::analogy Think of a juicer
You put fruit in (the input), press the button (call the function), and juice comes out (the return value). Same machine, any fruit.
:::

```js
function calculateTotal(price, qty) {
  const total = price * qty;
  return total;                       // send the result back
}

const bill = calculateTotal(499, 3);  // "call" the function → 1497
console.log(bill);

// Arrow function: a shorter way to write the same thing
const calculateTotal2 = (price, qty) => price * qty;

// Default values for parameters
function greet(name = "friend") {
  return `Hello, ${name}!`;
}
greet();          // "Hello, friend!"
greet("Ravi");    // "Hello, Ravi!"
```

:::tip Small functions with clear names
`calculateTotal`, `isValidEmail`, `sendWelcomeEmail`. A good function does **one** thing and its name says what. You'll write hundreds of these as a backend developer.
:::

## Arrays: lists

```js
const scores = [72, 88, 95];

console.log(scores[0]);        // 72  ← counting starts at 0!
console.log(scores.length);    // 3

scores.push(60);               // add to the end → [72, 88, 95, 60]
scores.pop();                  // remove the last → [72, 88, 95]
console.log(scores.includes(88));   // true
console.log(scores.indexOf(95));    // 2
```

## Objects: labelled boxes

An **object** groups related values under names (called **keys** or **properties**).

```js
const user = {
  id: 1,
  name: "Asha",
  email: "asha@example.com",
  isAdmin: false,
  address: { city: "Pune", pin: "411001" },   // objects can hold objects
  hobbies: ["chess", "cycling"],               // and lists
};

console.log(user.name);             // "Asha"
console.log(user.address.city);     // "Pune"
console.log(user["email"]);         // another way to read a property

user.isAdmin = true;                // change a property
user.phone = "9876543210";          // add a new one
delete user.phone;                  // remove one
```

### A list of objects: what data from a database looks like

```js
const products = [
  { id: 1, name: "Pen", price: 10 },
  { id: 2, name: "Notebook", price: 60 },
  { id: 3, name: "Bag", price: 900 },
];

for (const product of products) {
  if (product.price > 50) {
    console.log(`${product.name} costs ₹${product.price}`);
  }
}
```

When your backend asks a database for rows, this is exactly the shape you get back: **an array of objects**. Get comfortable with it.

:::try Try it yourself
Write a file `shop.js` with:
1. An array `cart` of 3 objects, each with `name`, `price`, `qty`.
2. A function `lineTotal(item)` that returns `price * qty`.
3. A loop that adds up all line totals into `total`.
4. If `total > 1000`, print "Free delivery!", otherwise print how much more is needed for free delivery.
:::

:::quiz
Q: What does `const` mean?
- The value is a constant number
- *The variable can't be given a new value
- The variable is private
> Use const by default; use let when the value must change.

Q: What does `["a", "b", "c"][1]` give you?
- "a"
- *"b"
- "c"
> Arrays count from 0, so index 1 is the second item.

Q: What is `5 === "5"`?
- true
- *false
> `===` checks type too: a number is not a string.

Q: How do you read the city from `user = { address: { city: "Pune" } }`?
- user.city
- *user.address.city
- user[city]
> Follow the path of keys with dots.
:::

:::remember
- A program runs top to bottom. `console.log` prints values.
- Types: string, number, boolean, null, undefined, array, object.
- `const` by default, `let` if it changes. Always `===`.
- `if/else` decides, loops repeat, functions are reusable recipes with inputs and a return value.
- Arrays are lists (start at index 0); objects are labelled boxes. A list of objects is what database rows look like.
:::

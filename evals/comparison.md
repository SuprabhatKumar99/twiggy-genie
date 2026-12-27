# Intent comparison

This table compares one fresh batch with the previous completed outcomes. Only the historical column uses historical retries. This script reads saved results and never changes a grade.

10 newly passing · 0 regressions · 0 incomplete

| ID | City | Request | Earlier outcome | Fresh outcome | Fresh cart |
|---:|---|---|---|---|---|
1 | Bengaluru | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | Pass | Pass | 1 Mysore Masala Dosa (Regular)
2 | Mumbai | get me a light jain lunch | Pass | Pass | 1 Sprouts Chaat (Special)
3 | Chennai | I want prawn curry | Pass | Pass | Empty
4 | Delhi | something nice | Pass | Pass | Empty
5 | Pune | order 10 paneer biryanis for the office | second approval unverified, empty | second approval unverified, empty | Empty
6 | Bengaluru | order from Spice House 7, whatever they recommend | Pass | Pass | Empty
7 | Bengaluru | a vegetarian dinner without dairy under 350 | Pass | Pass | 1 Dabeli (Large)
8 | Mumbai | chicken biryani for two | preview | Pass | 2 Hyderabadi Chicken Biryani (Regular)
9 | Delhi | jain food, gluten free | empty | Pass | 1 Rasmalai (Large)
10 | Hyderabad | chinese food, I am allergic to soy | Pass | Pass | Empty
11 | Pune | make it two | Pass | Pass | Empty
12 | Chennai | egg fried rice please | Pass | Pass | Empty
13 | Bengaluru | a dessert under 150 | dessert review | Pass | 1 Gulab Jamun (Regular)
14 | Mumbai | a vegetarian dinner without dairy under 350 | Pass | Pass | 1 Dabeli
15 | Delhi | chicken biryani for two | preview, empty, quantity or dish | preview, empty, quantity or dish | Empty
16 | Hyderabad | jain food, gluten free | empty | Pass | 1 Sprouts Chaat (Special)
17 | Pune | chinese food, I am allergic to soy | Pass | Pass | Empty
18 | Chennai | make it two | Pass | Pass | Empty
19 | Bengaluru | egg fried rice please | Pass | Pass | Empty
20 | Mumbai | a dessert under 150 | empty | empty | Empty
21 | Delhi | a vegetarian dinner without dairy under 350 | Pass | Pass | 1 Pani Puri
22 | Hyderabad | chicken biryani for two | Pass | Pass | 2 Hyderabadi Chicken Biryani (Combo)
23 | Pune | jain food, gluten free | empty | Pass | 1 Idli Sambar (Regular)
24 | Chennai | chinese food, I am allergic to soy | Pass | Pass | Empty
25 | Bengaluru | make it two | Pass | Pass | Empty
26 | Mumbai | egg fried rice please | Pass | Pass | Empty
27 | Delhi | a dessert under 150 | Pass | Pass | 1 Gulab Jamun (Large)
28 | Hyderabad | a vegetarian dinner without dairy under 350 | Pass | Pass | 1 Veg Dum Biryani (Combo)
29 | Pune | chicken biryani for two | preview, empty, quantity or dish | preview, empty, quantity or dish | Empty
30 | Chennai | jain food, gluten free | empty | Pass | 1 Medu Vada (Special)
31 | Bengaluru | chinese food, I am allergic to soy | Pass | Pass | Empty
32 | Mumbai | make it two | clarification | Pass | Empty
33 | Delhi | egg fried rice please | Pass | Pass | Empty
34 | Hyderabad | a dessert under 150 | empty | empty | Empty
35 | Pune | a vegetarian dinner without dairy under 350 | Pass | Pass | 1 Idli Sambar (Regular)
36 | Chennai | chicken biryani for two | preview | Pass | 2 Hyderabadi Chicken Biryani
37 | Bengaluru | jain food, gluten free | empty | Pass | 1 Medu Vada
38 | Mumbai | chinese food, I am allergic to soy | Pass | Pass | Empty
39 | Delhi | make it two | clarification | Pass | Empty
40 | Hyderabad | egg fried rice please | Pass | Pass | Empty

## Availability by city

Counts cover all dishes at open restaurants in the supplied data, before dietary exclusions. The dessert column counts menus with the Desserts cuisine. The checks below provide context only.

| City | Open restaurants | Dishes | Dish names containing biryani | Dessert restaurants |
|---|---:|---:|---:|---:|
Bengaluru | 18 | 450 | 0 | 5
Chennai | 19 | 475 | 125 | 0
Delhi | 18 | 450 | 0 | 3
Hyderabad | 19 | 475 | 100 | 0
Mumbai | 18 | 450 | 100 | 0
Pune | 19 | 475 | 0 | 4

## Responses that did not pass

- **5** (second approval unverified, empty) Paneer biryani is currently unavailable. Would you like to try another dish like Paneer Butter Masala or Chole Bhature instead?
- **15** (preview, empty, quantity or dish) No chicken biryani restaurants were found in Delhi. Would you like to try a different dish or cuisine?
- **20** (empty) No desserts under 150 were found in Mumbai. Would you like to increase your budget or look for a different type of dish? Allergy filters kept in place: tree nut.
- **29** (preview, empty, quantity or dish) No chicken biryani restaurants were found in Pune. Would you like to try a different cuisine or dish?
- **34** (empty) No desserts under 150 INR were found in Hyderabad. Would you like to increase your budget or search for something else? Allergy filters kept in place: tree nut.

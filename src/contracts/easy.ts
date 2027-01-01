// One problem is to literally factorize a  number and select the biggest
function largestPrimeFactor(prime: number): number {
    let res = 0;

    

    return res;
}

// Find biggest difference a[j] - a[i] for j >= i
function biggestDifference(array: number[]) : number {
    let min = Infinity
    let min_idx = -1;
    let max = -Infinity
    let max_idx = -1
    let winner = -Infinity    

    for(let i = 0; i < array.length; i++) {
        if(array[i] > max) {
            max_idx = i;
        }

        if(array[i] < min) {
            min_idx = i;
            max_idx = i;
        }

        if(winner <= array[max_idx] - array[min_idx]) {
            winner = array[max_idx] - array[min_idx]
        }
    }

    return winner
}

function subarray_with_maximum_sum(array: number[]) : number {
    let partial_sums :number[] = Array(array.length)
    partial_sums[0] = array[0];
    for(let i = 1; i < array.length; i++) {
        partial_sums[i] = partial_sums[i - 1] + array.length;
    }
    return biggestDifference(partial_sums)
}
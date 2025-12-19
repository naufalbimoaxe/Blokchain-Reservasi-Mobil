// SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

contract CarRental {
    // 1. Simpan alamat Admin/Owner
    address public owner; // <--- TAMBAHAN

    struct Reservation {
        address renter;
        string carType;
        uint256 pickUpDate;
        uint256 dropOffDate;
        bool confirmed;
    }

    mapping(uint256 => Reservation) public reservations;
    uint256 public reservationCount;

    event CarBooked(address indexed renter, string carType, uint256 pickUpDate, uint256 dropOffDate);
    event ReservationConfirmed(uint256 indexed reservationId);
    event ReservationCanceled(uint256 indexed reservationId);

    constructor() {
        // 2. Set akun pen-deploy sebagai Owner otomatis
        owner = msg.sender; // <--- TAMBAHAN
        reservationCount = 0;
    }

    function bookCar(
        string memory _carType,
        uint256 _pickUpDate,
        uint256 _dropOffDate
    ) external payable {
        require(msg.value > 0, "Payment required");
        reservations[reservationCount] = Reservation(
            msg.sender,
            _carType,
            _pickUpDate,
            _dropOffDate,
            false
        );
        reservationCount++;
        emit CarBooked(msg.sender, _carType, _pickUpDate, _dropOffDate);
    }

    // Fungsi Validasi oleh Admin
    function confirmReservation(uint256 _id) external {
        // 3. CEK: Apakah pengirim adalah Owner? Jika bukan, tolak!
        require(msg.sender == owner, "Only Admin can confirm reservation"); // <--- TAMBAHAN UTAMA

        require(_id < reservationCount, "Invalid ID");
        reservations[_id].confirmed = true;
        emit ReservationConfirmed(_id);
    }

    function cancelReservation(uint256 _id) external {
        require(_id < reservationCount, "Invalid ID");
        // Opsional: Bolehkan admin membatalkan juga jika perlu
        // require(msg.sender == reservations[_id].renter || msg.sender == owner, "Not authorized");
        
        delete reservations[_id];
        emit ReservationCanceled(_id);
    }

    receive() external payable {}
    fallback() external payable {}
}